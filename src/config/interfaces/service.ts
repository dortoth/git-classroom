import type { IPlatform } from './platform.js';
import type { IRepoFile } from './repository-files.js';
import type { IRepository } from './repository.js';
import type { IFileChange } from './files.js';

type Role = 'member' | 'admin' | 10 | 30 | 40 | 50;

export interface IService {
  loadOrganization(token: string): Promise<{ name: string; id?: number; url: string }[]>;
  listOrgaMembers(platform: IPlatform): Promise<{ name: string; userId?: number; role: string }[]>;
  listOrgaAdmins(platform: IPlatform): Promise<{ name: string; userId?: number; role: string }[]>;
  createNewInvitation(platform: IPlatform, email: string, role: Role): Promise<void>;
  removeUserFromOrg(platform: IPlatform, user: string | number): Promise<void>;

  createTemplateRepository(
    platform: IPlatform,
    repoName: string,
    withReadme?: boolean,
  ): Promise<string>;
  loadTemplateRepos(platform: IPlatform): Promise<IRepository[]>;
  loadStudentRepos(platform: IPlatform): Promise<IRepository[]>;
  listAllContestOfRepo(platform: IPlatform, repo: IRepository, path?: string): Promise<IRepoFile[]>;
  getFileContent(platform: IPlatform, repo: IRepository, path: string): Promise<string>;
  updateFileContent(
    platform: IPlatform,
    repo: IRepository,
    file: IFileChange,
    isUpdate?: boolean,
  ): Promise<void>;
  deleteFile(
    platform: IPlatform,
    repo: IRepository,
    path: string,
    message: string,
    sha?: string,
  ): Promise<void>;

  createRepoFromTemplate(
    platform: IPlatform,
    template: IRepository,
    nameOfNewRepo: string,
  ): Promise<IRepository>;
  createFeedbackBranch(platform: IPlatform, repo: IRepository): Promise<void>;
  addStudentToRepo(
    platform: IPlatform,
    repo: IRepository,
    userName: string,
    role?: Role,
  ): Promise<void>;
  createNewPullRequest(platform: IPlatform, repo: IRepository): Promise<number>;
}
