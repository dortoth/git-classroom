import axios from 'axios';
import { GITLAB_API_URL, GITLAB_LOGIN } from '../config/config.js';
import type { IService } from '../config/interfaces/service.js';
import type { IPlatform } from '../config/interfaces/platform.js';
import { access } from 'node:fs';

export class GitLabService implements IService {
  //-------------- GitLab Login --------------------
  async requestGitLabToken(deviceCode: string) {
    const response = await axios.post(
      GITLAB_LOGIN.tokenUrl,
      {
        client_id: GITLAB_LOGIN.clientId,
        device_code: deviceCode,
        grant_type: 'urn:ietf:params:oauth:grant-type:device_code',
      },
      {
        headers: { Accept: 'application/json' },
        validateStatus: () => true,
      },
    );

    return response.data;
  }

  async gitlabLoginApi() {
    const res = await axios.post(
      GITLAB_LOGIN.deviceCodeUrl,
      { client_id: GITLAB_LOGIN.clientId },
      { headers: { Accept: 'application/json' } },
    );
    return res.data;
  }

  //-------------- GitLab Main Menu --------------------
  async loadOrganization(token: string): Promise<{ name: string; id?: number }[]> {
    const res = await axios.get(`${GITLAB_API_URL}/groups`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return res.data.map((org: { name: string; id: number }) => ({ name: org.name, id: org.id }));
  }

  //-------------- GitLab Manage Members --------------------
  async listOrgaMembers(
    platform: IPlatform,
  ): Promise<{ name: string; userId?: number; role: string }[]> {
    const res = await axios.get(`${GITLAB_API_URL}/groups/${platform.owner}/members`, {
      headers: {
        Authorization: `Bearer ${platform.token}`,
      },
    });

    return res.data
      .filter((mem: { access_level: number }) => mem.access_level === 30)
      .map((mem: { username: string; id: number }) => ({
        name: mem.username,
        userId: mem.id,
        role: 'member',
      }));
  }

  async listOrgaAdmins(
    platform: IPlatform,
  ): Promise<{ name: string; userId?: number; role: string }[]> {
    const res = await axios.get(`${GITLAB_API_URL}/groups/${platform.owner}/members`, {
      headers: {
        Authorization: `Bearer ${platform.token}`,
      },
    });

    return res.data
      .filter((mem: { access_level: number }) => mem.access_level === 40 || mem.access_level === 50)
      .map((mem: { username: string; access_level: number; id: number }) => ({
        name: mem.username,
        userId: mem.id,
        role: mem.access_level === 50 ? 'admin' : 'co-teacher',
      }));
  }

  async createNewInvitation(platform: IPlatform, email: string, role: 50 | 40 | 30): Promise<void> {
    await axios.post(
      `${GITLAB_API_URL}/groups/${platform.owner}/invitations`,
      {
        email: email,
        access_level: role,
      },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
        },
      },
    );
  }

  async removeUserFromOrg(platform: IPlatform, userId: string | number): Promise<void> {
    await axios.delete(`${GITLAB_API_URL}/groups/${platform.owner}/members/${userId}`, {
      headers: {
        Authorization: `Bearer ${platform.token}`,
      },
    });
  }

  async createSubGroup(platform: IPlatform, ) {}

  createTemplateRepository(
    platform: IPlatform,
    repoName: string,
    isTemplate?: boolean,
  ): Promise<string> {
    throw new Error('Method not implemented.');
  }
  loadAllRepos(
    platform: IPlatform,
  ): Promise<{ name: string; owner: string; isTemplate: boolean }[]> {
    throw new Error('Method not implemented.');
  }
  listAllContestOfRepo(
    platform: IPlatform,
    repoName: string,
    path?: string,
  ): Promise<{ name: string; path: string; type: 'file' | 'dir'; sha?: string }[]> {
    throw new Error('Method not implemented.');
  }
  getFileContent(platform: IPlatform, repoName: string, path: string): Promise<string> {
    throw new Error('Method not implemented.');
  }
  updateFileContent(
    platform: IPlatform,
    repoName: string,
    path: string,
    message: string,
    content: string,
    sha?: string,
  ): Promise<void> {
    throw new Error('Method not implemented.');
  }
  deleteFile(
    platform: IPlatform,
    repoName: string,
    path: string,
    message: string,
    sha?: string,
  ): Promise<void> {
    throw new Error('Method not implemented.');
  }
  createRepoFromTemplate(
    platform: IPlatform,
    templateRepoOwner: string,
    templateRepo: string,
    nameOfNewRepo: string,
  ): Promise<void> {
    throw new Error('Method not implemented.');
  }
  createFeedbackBranch(platform: IPlatform, repoName: string): Promise<void> {
    throw new Error('Method not implemented.');
  }
  addStudentToRepo(
    platform: IPlatform,
    repoName: string,
    userName: string,
    role?: 'member' | 'admin',
  ): Promise<void> {
    throw new Error('Method not implemented.');
  }
  createNewPullRequest(platform: IPlatform, repoName: string): Promise<number> {
    throw new Error('Method not implemented.');
  }
}
