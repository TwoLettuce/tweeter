// AI-assisted: see AI-ATTRIBUTION.md
import { StatusDto } from "tweeter-shared";
import { Service } from "./Service";
import { IStatusDAO } from "../dao/status/IStatusDAO";
import { IDAOFactory } from "../dao/factory/IDAOFactory";
import { QueueProvider } from "../queue/QueueProvider";

export class StatusService extends Service {
  private statusDAO: IStatusDAO;
  private queueProvider: QueueProvider;
  public constructor(factory: IDAOFactory) {
    super(factory);
    this.statusDAO = factory.getStatusDAO();
    this.queueProvider = new QueueProvider();
  }
  public async postStatus(token: string, newStatus: StatusDto): Promise<void> {
    await this.authenticate(token);
    await this.statusDAO.postToStory(newStatus);
    await this.queueProvider.queuePostUpdateFeeds(
      newStatus,
      newStatus.user.alias,
    );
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
