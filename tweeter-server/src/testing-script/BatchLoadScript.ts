// AI-assisted: see AI-ATTRIBUTION.md
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  BatchWriteCommand,
  BatchWriteCommandInput,
  DynamoDBDocumentClient,
  GetCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import * as bcrypt from "bcryptjs";
import { User } from "tweeter-shared";

const DEFAULT_FOLLOWEE_ALIAS = "@Daisy";
const DEFAULT_FOLLOWER_COUNT = 10_000;
const DEFAULT_BATCH_SIZE = 25;
const DEFAULT_FOLLOWER_ALIAS_PREFIX = "@loadtest";
const DEFAULT_PASSWORD = "password";
const DEFAULT_IMAGE_URL =
  "https://faculty.cs.byu.edu/~jwilkerson/cs340/tweeter/images/donald_duck.png";

const tables = {
  users: process.env.USERS_TABLE ?? "Users",
  follows: process.env.FOLLOWS_TABLE ?? "Follows",
  followCounts: process.env.FOLLOW_COUNTS_TABLE ?? "FollowCounts",
};

const followerCount = readPositiveInteger(
  "LOAD_TEST_FOLLOWER_COUNT",
  DEFAULT_FOLLOWER_COUNT,
);
const batchSize = readPositiveInteger(
  "LOAD_TEST_BATCH_SIZE",
  DEFAULT_BATCH_SIZE,
);
if (batchSize > 25) {
  throw new Error(
    "LOAD_TEST_BATCH_SIZE cannot exceed DynamoDB's 25-item batch limit.",
  );
}

const followeeAlias =
  process.env.LOAD_TEST_FOLLOWEE_ALIAS ?? DEFAULT_FOLLOWEE_ALIAS;
const followerAliasPrefix =
  process.env.LOAD_TEST_ALIAS_PREFIX ?? DEFAULT_FOLLOWER_ALIAS_PREFIX;
const followerPassword = process.env.LOAD_TEST_PASSWORD ?? DEFAULT_PASSWORD;
const followerImageUrl = process.env.LOAD_TEST_IMAGE_URL ?? DEFAULT_IMAGE_URL;
const runId =
  process.env.LOAD_TEST_RUN_ID ??
  `${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

main().catch((error: unknown) => {
  console.error("Load test setup failed:", error);
  process.exitCode = 1;
});

async function main(): Promise<void> {
  console.log(`Run ID: ${runId}`);
  console.log(
    `Set LOAD_TEST_RUN_ID=${runId} to reuse these aliases if this run needs to be resumed.`,
  );
  await verifyFolloweeExists();

  console.log(
    `Creating ${followerCount.toLocaleString()} users and follow-count records`,
  );
  const userStart = Date.now();
  await createUsers();
  reportDuration("User and follow-count writes", userStart);

  console.log(
    `Creating ${followerCount.toLocaleString()} follows to ${followeeAlias}`,
  );
  const followStart = Date.now();
  await createFollows();
  reportDuration("Follow writes", followStart);

  console.log("Updating the followee's follower count");
  await incrementFolloweeFollowerCount();
  console.log("Load test data created successfully.");
  console.log(`Run ID: ${runId}`);
  console.log(
    `Follower aliases: ${followerAliasPrefix}${runId}-1 through ${followerAliasPrefix}${runId}-${followerCount}`,
  );
}

async function verifyFolloweeExists(): Promise<void> {
  const [userResponse, countResponse] = await Promise.all([
    client.send(
      new GetCommand({
        TableName: tables.users,
        Key: { alias: followeeAlias },
        ConsistentRead: true,
      }),
    ),
    client.send(
      new GetCommand({
        TableName: tables.followCounts,
        Key: { alias: followeeAlias },
        ConsistentRead: true,
      }),
    ),
  ]);

  if (!userResponse.Item) {
    throw new Error(
      `Create ${followeeAlias} in the Users table before running this script.`,
    );
  }

  if (
    !countResponse.Item ||
    typeof countResponse.Item.followerCount !== "number" ||
    typeof countResponse.Item.followeeCount !== "number"
  ) {
    throw new Error(
      `Create a FollowCounts record for ${followeeAlias} with numeric followerCount and followeeCount values before running this script.`,
    );
  }
}

async function createUsers(): Promise<void> {
  const passwordHash = await bcrypt.hash(followerPassword, 10);

  for (let start = 0; start < followerCount; start += batchSize) {
    const end = Math.min(start + batchSize, followerCount);
    const users: Record<string, unknown>[] = [];
    const counts: Record<string, unknown>[] = [];

    for (let index = start; index < end; index++) {
      const number = index + 1;
      const alias = followerAlias(number);
      const user = new User(
        `LoadTest_${number}`,
        "Follower",
        alias,
        followerImageUrl,
      );

      users.push({
        ...user.dto,
        passwordHash,
      });
      counts.push({ alias, followerCount: 0, followeeCount: 1 });
    }

    await writeBatch(tables.users, users);
    await writeBatch(tables.followCounts, counts);
    logProgress("Created users", end);
  }
}

async function createFollows(): Promise<void> {
  for (let start = 0; start < followerCount; start += batchSize) {
    const end = Math.min(start + batchSize, followerCount);
    const follows = Array.from({ length: end - start }, (_, offset) => ({
      followerAlias: followerAlias(start + offset + 1),
      followeeAlias,
    }));

    await writeBatch(tables.follows, follows);
    logProgress("Created follows", end);
  }
}

function followerAlias(number: number): string {
  return `${followerAliasPrefix}${runId}-${number}`;
}

async function writeBatch(
  tableName: string,
  items: Record<string, unknown>[],
): Promise<void> {
  let requestItems: NonNullable<BatchWriteCommandInput["RequestItems"]> = {
    [tableName]: items.map((Item) => ({ PutRequest: { Item } })),
  };
  let attempts = 0;

  while (Object.keys(requestItems).length > 0) {
    try {
      const response = await client.send(
        new BatchWriteCommand({ RequestItems: requestItems }),
      );
      requestItems = response.UnprocessedItems ?? {};
    } catch (error) {
      if (!isRetryableThrottle(error) || attempts >= 10) {
        throw error;
      }

      attempts += 1;
      console.log(`${tableName}: throttled; retry ${attempts}/10 after backoff`);
      await delay(retryDelay(attempts));
      continue;
    }

    if (Object.keys(requestItems).length > 0) {
      if (attempts >= 10) {
        throw new Error(
          `DynamoDB still has unprocessed writes for ${tableName} after 10 retries.`,
        );
      }
      attempts += 1;

      const unprocessedCount = Object.values(requestItems).reduce(
        (total, requests) => total + (requests?.length ?? 0),
        0,
      );
      console.log(
        `${tableName}: retry ${attempts} for ${unprocessedCount} unprocessed items`,
      );
      await delay(retryDelay(attempts));
    }
  }
}

function isRetryableThrottle(error: unknown): boolean {
  const name = (error as { name?: string })?.name;
  return (
    name === "ProvisionedThroughputExceededException" ||
    name === "ThrottlingException" ||
    name === "RequestLimitExceeded"
  );
}

function retryDelay(attempt: number): number {
  const maximumDelay = Math.min(100 * 2 ** (attempt - 1), 2_000);
  return Math.floor(maximumDelay * (0.5 + Math.random() * 0.5));
}

async function incrementFolloweeFollowerCount(): Promise<void> {
  await client.send(
    new UpdateCommand({
      TableName: tables.followCounts,
      Key: { alias: followeeAlias },
      UpdateExpression: "ADD followerCount :increment",
      ConditionExpression:
        "attribute_exists(alias) AND attribute_exists(followerCount)",
      ExpressionAttributeValues: { ":increment": followerCount },
    }),
  );
}

function logProgress(label: string, completed: number): void {
  if (completed % 1_000 === 0 || completed === followerCount) {
    console.log(
      `${label}: ${completed.toLocaleString()} / ${followerCount.toLocaleString()}`,
    );
  }
}

function reportDuration(label: string, start: number): void {
  const seconds = (Date.now() - start) / 1_000;
  console.log(`${label} took ${seconds.toFixed(2)} seconds`);
}

function readPositiveInteger(name: string, defaultValue: number): number {
  const configuredValue = process.env[name];
  if (configuredValue === undefined) return defaultValue;

  const parsedValue = Number(configuredValue);
  if (!Number.isSafeInteger(parsedValue) || parsedValue < 1) {
    throw new Error(`${name} must be a positive integer.`);
  }
  return parsedValue;
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}
