// AI-assisted: see AI-ATTRIBUTION.md
import { StatusDto } from "tweeter-shared";
import { AwsDAOFactory } from "../../model/dao/factory/AwsDAOFactory";
import { FeedService } from "../../model/service/FeedService";

interface FeedFanoutTask {
  status: StatusDto;
  followerAliases: string[];
}

interface SqsRecord {
  body: string;
}

interface FeedFanoutTasksQueueEvent {
  Records: SqsRecord[];
}

export const feedFanoutTasksHandler = async (
  event: FeedFanoutTasksQueueEvent,
): Promise<void> => {
  const feedService = new FeedService(new AwsDAOFactory());

  for (const record of event.Records) {
    const task = JSON.parse(record.body) as FeedFanoutTask;
    await feedService.addStatusToFeeds(task.status, task.followerAliases);
  }
};
