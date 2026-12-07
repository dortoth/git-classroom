import type { IPlatform } from './platform.js';

type Role = 'member' | 'admin';

export interface IService {
  loadOrganization(token: string): Promise<string[]>;
  listOrgaMembers(platform: IPlatform): Promise<{ name: string; role: string }[]>;
  listOrgaAdmins(platform: IPlatform): Promise<{ name: string; role: string }[]>;
  createNewInvitation(platform: IPlatform, email: string, role: Role): Promise<void>;
  removeUserFromOrg(platform: IPlatform, username: string): Promise<void>;

  createTemplateRepository(
    platform: IPlatform,
    repoName: string,
    isTemplate?: boolean,
  ): Promise<string>;
  loadAllRepos(
    platform: IPlatform,
  ): Promise<{ name: string; owner: string; isTemplate: boolean }[]>;
  listAllContestOfRepo(
    platform: IPlatform,
    repoName: string,
    path?: string,
  ): Promise<{ name: string; path: string; type: 'file' | 'dir'; sha?: string }[]>;
  getFileContent(platform: IPlatform, repoName: string, path: string): Promise<string>;
  updateFileContent(
    platform: IPlatform,
    repoName: string,
    path: string,
    message: string,
    content: string,
    sha?: string,
  ): Promise<void>;
  deleteFile(
    platform: IPlatform,
    repoName: string,
    path: string,
    message: string,
    sha?: string,
  ): Promise<void>;

  createRepoFromTemplate(
    platform: IPlatform,
    templateRepoOwner: string,
    templateRepo: string,
    nameOfNewRepo: string,
  ): Promise<void>;
  createFeedbackBranch(platform: IPlatform, repoName: string): Promise<void>;
  addStudentToRepo(
    platform: IPlatform,
    repoName: string,
    userName: string,
    role?: Role,
  ): Promise<void>;
  createNewPullRequest(platform: IPlatform, repoName: string): Promise<number>;
}
