// AI-assisted: see AI-ATTRIBUTION.md
import { StatusDto } from "tweeter-shared";
import { Service } from "./Service";
import { IStatusDAO } from "../dao/status/IStatusDAO";
import { IDAOFactory } from "../dao/factory/IDAOFactory";
import { IFollowDAO } from "../dao/follow/IFollowDAO";

export class StatusService extends Service {
  private statusDAO: IStatusDAO;
  private followDAO: IFollowDAO;
  public constructor(factory: IDAOFactory) {
    super(factory);
    this.statusDAO = factory.getStatusDAO();
    this.followDAO = factory.getFollowDAO();
  }
  public async postStatus(token: string, newStatus: StatusDto): Promise<void> {
    await this.authenticate(token);
    await this.statusDAO.postToStory(newStatus);
    const followerAliases = await this.followDAO.getFollowerAliases(
      newStatus.user.alias,
    );
    await this.statusDAO.postToFeeds(newStatus, followerAliases);
  }

  public async loadMoreFeedItems(
    token: string,
    userAlias: string,
    pageSize: number,
    lastItem: StatusDto | null,
  ): Promise<[StatusDto[], boolean]> {
    await this.authenticate(token);

    return await this.statusDAO.getFeed(userAlias, pageSize, lastItem);
  }

  public async loadMoreStoryItems(
    token: string,
    userAlias: string,
    pageSize: number,
    lastItem: StatusDto | null,
  ): Promise<[StatusDto[], boolean]> {
    await this.authenticate(token);

    return await this.statusDAO.getStory(userAlias, pageSize, lastItem);
  }
}
