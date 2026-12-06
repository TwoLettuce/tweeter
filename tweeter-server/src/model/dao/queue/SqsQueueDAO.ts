// AI-assisted: see AI-ATTRIBUTION.md
import { SendMessageCommand, SQSClient } from "@aws-sdk/client-sqs";
import { StatusDto } from "tweeter-shared";
import { QueueDAO } from "./QueueDAO";

export class SqsQueueDAO implements QueueDAO {
  private static readonly sqsClient = new SQSClient({});

  public async queuePostUpdateFeeds(
    status: StatusDto,
    alias: string,
  ): Promise<void> {
    await this.sendMessage("STATUS_POSTS_QUEUE_URL", { status, alias });
  }

  public async queueFeedFanoutTask(
    status: StatusDto,
    followerAliases: string[],
  ): Promise<void> {
    await this.sendMessage("FEED_FANOUT_TASKS_QUEUE_URL", {
      status,
      followerAliases,
    });
  }

  private async sendMessage(
    queueUrlVariable: "STATUS_POSTS_QUEUE_URL" | "FEED_FANOUT_TASKS_QUEUE_URL",
    message: Record<string, unknown>,
  ): Promise<void> {
    const queueUrl = process.env[queueUrlVariable];
    if (!queueUrl) {
      throw new Error(`${queueUrlVariable} is not configured`);
    }

    await SqsQueueDAO.sqsClient.send(
      new SendMessageCommand({
        QueueUrl: queueUrl,
        MessageBody: JSON.stringify(message),
      }),
    );
  }
}
