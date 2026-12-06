// AI-assisted: see AI-ATTRIBUTION.md
import { IAuthDAO } from "../auth/IAuthDAO";
import { IFollowDAO } from "../follow/IFollowDAO";
import { IStatusDAO } from "../status/IStatusDAO";
import { IUserDAO } from "../user/IUserDAO";
import { IUserImageDAO } from "../user/IUserImageDAO";
import { IPasswordEncryptor } from "../user/IPasswordEncryptor";
import { QueueDAO } from "../queue/QueueDAO";

export interface IDAOFactory {
  getUserDAO(): IUserDAO;
  getAuthDAO(): IAuthDAO;
  getFollowDAO(): IFollowDAO;
  getStatusDAO(): IStatusDAO;
  getQueueDAO(): QueueDAO;
  getUserImageDAO(): IUserImageDAO;
  getPasswordEncryptor(): IPasswordEncryptor;
}
