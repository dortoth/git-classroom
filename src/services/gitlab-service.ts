import axios from 'axios';
import { GITLAB_API_URL, GITLAB_LOGIN } from '../config/config.js';
import type { IService } from '../config/interfaces/service.js';
import type { IPlatform } from '../config/interfaces/platform.js';
import type { IRepoFile } from '../config/interfaces/repository-files.js';
import type { IRepository } from '../config/interfaces/repository.js';
import type { IFileChange } from '../config/interfaces/files.js';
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
    const res = await axios.get(`${GITLAB_API_URL}/groups/${platform.id}/members`, {
      headers: {
        Authorization: `Bearer ${platform.token}`,
      },
    });

    return res.data
      .filter((mem: { access_level: number }) => mem.access_level === 10 || mem.access_level === 30)
      .map((mem: { username: string; id: number }) => ({
        name: mem.username,
        userId: mem.id,
        role: 'member',
      }));
  }

  async listOrgaAdmins(
    platform: IPlatform,
  ): Promise<{ name: string; userId?: number; role: string }[]> {
    const res = await axios.get(`${GITLAB_API_URL}/groups/${platform.id}/members`, {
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

  async createNewInvitation(
    platform: IPlatform,
    email: string,
    role: 50 | 40 | 30 | 10,
  ): Promise<void> {
    await axios.post(
      `${GITLAB_API_URL}/groups/${platform.id}/invitations`,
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
    await axios.delete(`${GITLAB_API_URL}/groups/${platform.id}/members/${userId}`, {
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

  async loadTemplateRepos(platform: IPlatform): Promise<IRepository[]> {
    const subGroupId = await this.getOrCreateTemplateSubGroup(platform);

    const res = await axios.get(`${GITLAB_API_URL}/groups/${subGroupId}/projects?per_page=100`, {
      headers: {
        Authorization: `Bearer ${platform.token}`,
      },
    });

    return res.data.map((repo: { id: number; name: string; namespace: { full_path: string } }) => ({
      id: repo.id,
      name: repo.name,
      owner: repo.namespace.full_path,
      isTemplate: true,
    }));
  }

  async listAllContestOfRepo(
    platform: IPlatform,
    repo: IRepository,
    path = '',
  ): Promise<IRepoFile[]> {
    const res = await axios.get(`${GITLAB_API_URL}/projects/${repo.id}/repository/tree`, {
      headers: {
        Authorization: `Bearer ${platform.token}`,
      },
      params: { path, per_page: 100 },
    });

    return res.data.map((file: { id: string; name: string; path: string; type: string }) => ({
      name: file.name,
      path: file.path,
      type: file.type === 'blob' ? 'file' : 'dir',
      sha: file.id,
    }));
  }

  async getFileContent(platform: IPlatform, repo: IRepository, path: string): Promise<string> {
    const res = await axios.get(
      `${GITLAB_API_URL}/projects/${repo.id}/repository/files/${encodeURIComponent(path)}`,
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
        },
        params: { ref: 'HEAD' },
      },
    );
    return Buffer.from(res.data.content ?? '', 'base64').toString('utf-8');
  }

  async updateFileContent(
    platform: IPlatform,
    repo: IRepository,
    file: IFileChange,
    isUpdate?: boolean,
  ): Promise<void> {
    if (isUpdate) {
      await axios.put(
        `${GITLAB_API_URL}/projects/${repo.id}/repository/files/${encodeURIComponent(file.path)}`,
        {
          branch: 'main',
          commit_message: file.message,
          content: file.content,
          encoding: 'base64',
        },
        {
          headers: {
            Authorization: `Bearer ${platform.token}`,
          },
        },
      );
    } else {
      await axios.post(
        `${GITLAB_API_URL}/projects/${repo.id}/repository/files/${encodeURIComponent(file.path)}`,
        {
          branch: 'main',
          commit_message: file.message,
          content: file.content,
          encoding: 'base64',
        },
        {
          headers: {
            Authorization: `Bearer ${platform.token}`,
          },
        },
      );
    }
  }

  async deleteFile(
    platform: IPlatform,
    repo: IRepository,
    path: string,
    message: string,
    sha?: string,
  ): Promise<void> {
    await axios.delete(
      `${GITLAB_API_URL}/projects/${repo.id}/repository/files/${encodeURIComponent(path)}`,
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
        },
        data: {
          branch: 'main',
          commit_message: message,
        },
      },
    );
  }

  async createRepoFromTemplate(
    platform: IPlatform,
    template: IRepository,
    nameOfNewRepo: string,
  ): Promise<IRepository> {
    const res = await axios.post(
      `${GITLAB_API_URL}/projects/${template.id}/fork`,
      {
        name: nameOfNewRepo,
        path: nameOfNewRepo,
        namespace_id: platform.id,
      },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
        },
      },
    );

    return {
      id: res.data.id,
      name: res.data.name,
      owner: res.data.namespace.full_path,
      isTemplate: false,
    };
  }

  async createFeedbackBranch(platform: IPlatform, repo: IRepository): Promise<void> {
    await axios.delete(`${GITLAB_API_URL}/projects/${repo.id}/protected_branches/main`, {
      headers: {
        Authorization: `Bearer ${platform.token}`,
      },
      validateStatus: (status) => status === 204 || status === 404,
    });

    await axios.post(
      `${GITLAB_API_URL}/projects/${repo.id}/protected_branches`,
      {
        name: 'main',
        push_access_level: 30,
        merge_access_level: 30,
      },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
        },
      },
    );

    await axios.post(
      `${GITLAB_API_URL}/projects/${repo.id}/repository/branches`,
      {
        branch: 'feedback',
        ref: 'main',
      },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
        },
      },
    );

    await axios.post(
      `${GITLAB_API_URL}/projects/${repo.id}/protected_branches`,
      {
        name: 'feedback',
        push_access_level: 40,
        merge_access_level: 40,
      },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
        },
      },
    );
  }

  async addStudentToRepo(
    platform: IPlatform,
    repo: IRepository,
    userName: string,
    role?: 'member' | 'admin',
  ): Promise<void> {
    await axios.post(
      `${GITLAB_API_URL}/projects/${repo.id}/members`,
      {
        username: userName,
        access_level: 30,
      },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
        },
      },
    );
  }

  async loadStudentRepos(platform: IPlatform): Promise<IRepository[]> {
    const studentRepos = await axios.get(
      `${GITLAB_API_URL}/groups/${platform.id}/projects?per_page=30`,
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
        },
      },
    );

    return studentRepos.data.map(
      (repo: { id: number; name: string; namespace: { full_path: string } }) => ({
        id: repo.id,
        name: repo.name,
        owner: repo.namespace.full_path,
        isTemplate: false,
      }),
    );
  }

  async createNewPullRequest(platform: IPlatform, repo: IRepository): Promise<number> {
    const res = await axios.post(
      `${GITLAB_API_URL}/projects/${repo.id}/merge_requests`,
      {
        title: 'feedback-pull-request',
        description: '**Please do not merge or commit on this pull request**',
        source_branch: 'main',
        target_branch: 'feedback',
      },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
        },
      },
    );
    return res.status;
  }
}
