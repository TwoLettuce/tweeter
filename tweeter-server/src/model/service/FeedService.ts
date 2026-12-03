// AI-assisted: see AI-ATTRIBUTION.md
import { StatusDto } from "tweeter-shared";
import { IFollowDAO } from "../dao/follow/IFollowDAO";
import { IDAOFactory } from "../dao/factory/IDAOFactory";
import { QueueProvider } from "../queue/QueueProvider";

const MAX_FOLLOWERS_PER_TASK = 200;

export class FeedService {
  private readonly followDAO: IFollowDAO;
  private readonly queueProvider: QueueProvider;

  public constructor(factory: IDAOFactory) {
    this.followDAO = factory.getFollowDAO();
    this.queueProvider = new QueueProvider();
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
      await this.queueProvider.queueFeedFanoutTask(
        status,
        followerAliases.slice(start, start + MAX_FOLLOWERS_PER_TASK),
      );
    }
  }
}
