// AI-assisted: see AI-ATTRIBUTION.md
import { StatusDto } from "tweeter-shared";

export interface QueueDAO {
  queuePostUpdateFeeds(status: StatusDto, alias: string): Promise<void>;
  queueFeedFanoutTask(
    status: StatusDto,
    followerAliases: string[],
  ): Promise<void>;
}
