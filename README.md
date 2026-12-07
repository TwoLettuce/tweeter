# Tweeter-Web

A starter project for the Tweeter Web application.

## Setting Up the Project

1. cd into the project root folder
1. Run 'npm install'
1. cd into the tweeter-shared folder
1. Run 'npm install'
1. Run 'npm run build'
1. cd into the tweeter-web folder
1. Run 'npm install'
1. Run 'npm run build'

**Note:** VS Code seems to have a bug. After doing this, you should be able to run the project but code editors report that they can't see the 'tweeter-shared' module. Restarting VS Code fixes the problem. You will likely need to restart VS Code every time you compile or build the 'tweeter-shared' module.

**Note:** If you are using Windows, make sure to use a Git Bash terminal instead of Windows Powershell. Otherwise, the scripts won't run properly in tweeter-shared and it will cause errors when building tweeter-web.

## Rebuilding the Project

Rebuild either module of the project (tweeter-shared or tweeter-web) by running 'npm run build' after making any code or configuration changes in the module. The 'tweeter-web' module is dependent on 'tweeter-shared', so if you change 'tweeter-shared' you will also need to rebuild 'tweeter-web'. After rebuilding 'tweeter-shared' you will likely need to restart VS Code (see note above under 'Setting Up the Project').

## Running the Project

Run the project by running 'npm start' from within the 'tweeter-web' folder.

## Testing

Run all configured Jest suites with `npm test` from `tweeter-web`, or run only the integration project with `npm run integration-test`. The database load-data script is a separate explicit command that writes to AWS.

### Create test users and followers

The server includes a DynamoDB load-data script at `tweeter-server/src/testing-script/BatchLoadScript.ts`. By default, it creates 10,000 test users, their follow-count records, and follows to `@Daisy`.

Before running it:

1. Deploy the server tables and make sure `@Daisy` exists in the `Users` table and has a `FollowCounts` item with numeric `followerCount` and `followeeCount` values.
1. Configure AWS credentials and a default AWS region for the AWS SDK (for example, with `aws configure` or an AWS profile). The identity must be allowed to read and write the `Users`, `FollowCounts`, and `Follows` tables.
1. In the DynamoDB console, increase provisioned write capacity before starting the script. The SAM template creates `Users`, `FollowCounts`, and `Follows` with only 1 WCU each, and the `Follows` table's `ByFollowee` global secondary index also starts at 1 WCU. For the default 10,000-record run, a practical starting point is 100 WCU on each of those three tables and on `ByFollowee`; the script writes one item per user to each table and one index entry per follow. WCU is a per-second rate, not the total number of records. Increase capacity if writes are throttled or if you want the run to finish sooner. The script retries temporary throttling, but stops after repeated failures. Restore the previous capacities when the load run is finished.
1. From the repository root, install dependencies and build the shared and server packages if you have not already done so:

   ```sh
   npm install
   cd tweeter-shared
   npm install
   npm run build
   cd ../tweeter-server
   npm install
   npm run build
   ```

1. From `tweeter-server`, run the compiled script:

   ```sh
   npm run load-test
   ```

The script prints a run ID and progress. Save the run ID if you need to resume a partially completed run; set `LOAD_TEST_RUN_ID` to that same value before rerunning so it uses the same aliases. The default password for generated users is `password`.

Optional environment variables can change the run: `LOAD_TEST_FOLLOWER_COUNT` sets the number of users/follows, `LOAD_TEST_FOLLOWEE_ALIAS` changes the target (default `@Daisy`), `LOAD_TEST_ALIAS_PREFIX` changes the generated alias prefix, and `USERS_TABLE`, `FOLLOWS_TABLE`, or `FOLLOW_COUNTS_TABLE` override table names. The batch size defaults to 25, DynamoDB's maximum, and cannot be set above 25.
