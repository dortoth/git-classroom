import axios from 'axios';
import { GITHUB_API_URL, GITLAB_API_URL, GITLAB_LOGIN } from '../config/config.js';
import type { IService } from '../config/interfaces/service.js';
import type { IPlatform } from '../config/interfaces/platform.js';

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
  async loadOrganization(token: string): Promise<{ name: string; id?: number; url: string }[]> {
    const res = await axios.get(`${GITLAB_API_URL}/groups`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    return res.data.map((org: { name: string; id: number; web_url: string }) => ({
      name: org.name,
      id: org.id,
      url: org.web_url,
    }));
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

  //-------------- GitLab Template Repository --------------------
  private async getOrCreateTemplateSubGroup(platform: IPlatform): Promise<number> {
    const res = await axios.get(`${GITLAB_API_URL}/groups/${platform.id}/subgroups?per_page=100`, {
      headers: {
        Authorization: `Bearer ${platform.token}`,
      },
    });

    const subGroup = res.data.find((group: { path: string }) => group.path === 'template');
    if (subGroup) return subGroup.id;

    const created = await axios.post(
      `${GITLAB_API_URL}/groups`,
      {
        name: 'template',
        path: 'template',
        parent_id: platform.id,
      },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
        },
      },
    );
    return created.data.id;
  }

  async createTemplateRepository(
    platform: IPlatform,
    repoName: string,
    withReadme = false,
  ): Promise<string> {
    const subGroupId = await this.getOrCreateTemplateSubGroup(platform);

    const res = await axios.post(
      `${GITLAB_API_URL}/projects`,
      {
        name: repoName,
        namespace_id: subGroupId,
        initialize_with_readme: withReadme,
      },
      {
        headers: { Authorization: `Bearer ${platform.token}` },
      },
    );
    return res.data.web_url;
  }

  async loadTemplateRepos(
    platform: IPlatform,
  ): Promise<{ name: string; owner: string; isTemplate: boolean }[]> {
    const subGroupId = await this.getOrCreateTemplateSubGroup(platform);

    const res = await axios.get(`${GITLAB_API_URL}/groups/${subGroupId}/projects?per_page=100`, {
      headers: {
        Authorization: `Bearer ${platform.token}`,
      },
    });

    return res.data.map((repo: { name: string; namespace: { full_path: string } }) => ({
      name: repo.name,
      owner: repo.namespace.full_path,
      isTemplate: true,
    }));
  }

  async listAllContestOfRepo(
    platform: IPlatform,
    repoName: string,
    path?: string,
  ): Promise<{ name: string; path: string; type: 'file' | 'dir'; sha?: string }[]> {
    const res = await axios.get(`${GITLAB_API_URL}/projects/${platform.id}/${repoName}/tree`, {
      headers: {
        Authorization: `Bearer ${platform.token}`,
      },
    });
    return res.data;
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

  async loadStudentRepos(
    platform: IPlatform,
  ): Promise<{ name: string; owner: string; isTemplate: boolean }[]> {
    const studentRepos = await axios.get(``);
    //TODO
    return [];
  }

  createNewPullRequest(platform: IPlatform, repoName: string): Promise<number> {
    throw new Error('Method not implemented.');
  }
}
