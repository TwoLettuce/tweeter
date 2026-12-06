// AI-assisted: see AI-ATTRIBUTION.md
import { StatusDto } from "tweeter-shared";
import { IFollowDAO } from "../dao/follow/IFollowDAO";
import { IDAOFactory } from "../dao/factory/IDAOFactory";
import { IStatusDAO } from "../dao/status/IStatusDAO";
import { QueueDAO } from "../dao/queue/QueueDAO";

const MAX_FOLLOWERS_PER_TASK = 200;

export class FeedService {
  private readonly followDAO: IFollowDAO;
  private readonly statusDAO: IStatusDAO;
  private readonly queueDAO: QueueDAO;

  public constructor(factory: IDAOFactory) {
    this.followDAO = factory.getFollowDAO();
    this.statusDAO = factory.getStatusDAO();
    this.queueDAO = factory.getQueueDAO();
  }

  public async addStatusToFeeds(
    status: StatusDto,
    followerAliases: string[],
  ): Promise<void> {
    await this.statusDAO.postToFeeds(status, followerAliases);
  }

  public async queueFeedUpdates(
    status: StatusDto,
    followeeAlias: string,
  ): Promise<void> {
    const followerAliases = await this.followDAO.getFollowerAliases(followeeAlias);

    for (
      let start = 0;
      start < followerAliases.length;
      start += MAX_FOLLOWERS_PER_TASK
    ) {
      await this.queueDAO.queueFeedFanoutTask(
        status,
        followerAliases.slice(start, start + MAX_FOLLOWERS_PER_TASK),
      );
    }
  }
}
