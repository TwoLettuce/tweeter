// AI-assisted: see AI-ATTRIBUTION.md
import { StatusDto } from "tweeter-shared";
import { AwsDAOFactory } from "../../model/dao/factory/AwsDAOFactory";
import { FeedService } from "../../model/service/FeedService";

interface StatusPostMessage {
  status: StatusDto;
  alias: string;
}

interface SqsRecord {
  body: string;
}

interface StatusPostsQueueEvent {
  Records: SqsRecord[];
}

export const postUpdateFeedMessagesHandler = async (
  event: StatusPostsQueueEvent,
): Promise<void> => {
  const feedService = new FeedService(new AwsDAOFactory());

  for (const record of event.Records) {
    const startTimeMillis = new Date().getTime();
    const message = JSON.parse(record.body) as StatusPostMessage;
    await feedService.queueFeedUpdates(message.status, message.alias);
    const elapsedTime = new Date().getTime() - startTimeMillis;
    if (elapsedTime < 1000) {
      await new Promise<void>((resolve) =>
        setTimeout(resolve, 1000 - elapsedTime),
      );
    }
  }
};
