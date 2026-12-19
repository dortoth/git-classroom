import axios from 'axios';
import { GITHUB_API_URL, GITHUB_LOGIN } from '../config/config.js';
import type { IPlatform } from '../config/interfaces/platform.js';
import type { IService } from '../config/interfaces/service.js';

export class GitHubService implements IService {
  // ----------- GitHub Login ------------------

  async requestGitHubToken(deviceCode: string) {
    const response = await axios.post(
      GITHUB_LOGIN.tokenUrl,
      {
        client_id: GITHUB_LOGIN.clientId,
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

  async githubLoginApi() {
    const res = await axios.post(
      GITHUB_LOGIN.deviceCodeUrl,
      { client_id: GITHUB_LOGIN.clientId, scope: 'admin:org repo' },
      { headers: { Accept: 'application/json' } },
    );
    return res.data;
  }

  // ----------- GitHub Menu ------------------

  async loadOrganization(token: string): Promise<{ name: string; id?: number; url: string }[]> {
    const res = await axios.get(`${GITHUB_API_URL}/user/orgs`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
      },
    });

    return res.data.map((org: { login: string; id: number }) => ({
      name: org.login,
      id: org.id,
      url: `https://github.com/${org.login}`,
    }));
  }

  async getMembersByRole(
    platform: IPlatform,
    role: 'member' | 'admin',
  ): Promise<{ name: string; userId?: number; role: string }[]> {
    const res = await axios.get<{ login: string }[]>(
      `${GITHUB_API_URL}/orgs/${platform.owner}/members`,
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
          Accept: 'application/vnd.github+json',
        },
        params: { per_page: 100, role },
      },
    );

    return res.data.map((m) => ({ name: m.login, role }));
  }

  async listOrgaMembers(
    platform: IPlatform,
  ): Promise<{ name: string; userId?: number; role: string }[]> {
    return this.getMembersByRole(platform, 'member');
  }

  async listOrgaAdmins(
    platform: IPlatform,
  ): Promise<{ name: string; userId?: number; role: string }[]> {
    return this.getMembersByRole(platform, 'admin');
  }

  async createNewInvitation(platform: IPlatform, email: string, role: 'member' | 'admin') {
    await axios.post(
      `${GITHUB_API_URL}/orgs/${platform.owner}/invitations`,
      { email: email, role: role },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
          Accept: 'application/vnd.github+json',
        },
      },
    );
  }

  async removeUserFromOrg(platform: IPlatform, username: string | number) {
    await axios.delete(`${GITHUB_API_URL}/orgs/${platform.owner}/memberships/${username}`, {
      headers: {
        Authorization: `Bearer ${platform.token}`,
        Accept: 'application/vnd.github+json',
      },
    });
  }

  //-------------- Template Repo Menu  ------------------

  async createTemplateRepository(
    platform: IPlatform,
    repoName: string,
    withReadme = false,
  ): Promise<string> {
    const res = await axios.post(
      `${GITHUB_API_URL}/orgs/${platform.owner}/repos`,
      {
        name: repoName,
        is_template: true,
        auto_init: withReadme,
      },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
          Accept: 'application/vnd.github+json',
        },
      },
    );
    return res.data.html_url;
  }

  async loadTemplateRepos(platform: IPlatform) {
    const res = await axios.get(`${GITHUB_API_URL}/orgs/${platform.owner}/repos`, {
      headers: {
        Authorization: `Bearer ${platform.token}`,
        Accept: 'application/vnd.github+json',
      },
    });
    return res.data
      .filter((repo: { is_template: boolean }) => repo.is_template)
      .map((repo: { name: string; owner: { login: string }; is_template: boolean }) => ({
        name: repo.name,
        owner: repo.owner.login,
        isTemplate: repo.is_template,
      }));
  }

  private contentsUrl(platform: IPlatform, repoName: string, path = '') {
    const cleanPath = path.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/');
    return `${GITHUB_API_URL}/repos/${platform.owner}/${repoName}/contents/${cleanPath}`;
  }

  async listAllContestOfRepo(platform: IPlatform, repoName: string, path = '') {
    const res = await axios.get(this.contentsUrl(platform, repoName, path), {
      headers: {
        Authorization: `Bearer ${platform.token}`,
        Accept: 'application/vnd.github+json',
      },
    });
    return res.data;
  }

  async getFileContent(platform: IPlatform, repoName: string, path: string): Promise<string> {
    const res = await axios.get(this.contentsUrl(platform, repoName, path), {
      headers: {
        Authorization: `Bearer ${platform.token}`,
        Accept: 'application/vnd.github+json',
      },
    });
    return Buffer.from(res.data.content ?? '', 'base64').toString('utf-8');
  }

  async updateFileContent(
    platform: IPlatform,
    repoName: string,
    path: string,
    message: string,
    content: string,
    sha?: string,
  ) {
    await axios.put(
      this.contentsUrl(platform, repoName, path),
      {
        message: message,
        content: content,
        sha: sha,
      },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
          Accept: 'application/vnd.github+json',
        },
      },
    );
  }

  async deleteFile(
    platform: IPlatform,
    repoName: string,
    path: string,
    message: string,
    sha: string,
  ) {
    await axios.delete(this.contentsUrl(platform, repoName, path), {
      headers: {
        Authorization: `Bearer ${platform.token}`,
        Accept: 'application/vnd.github+json',
      },
      data: {
        message: message,
        sha: sha,
      },
    });
  }

  //-------------- Student Repository Menu ------------------
  async createRepoFromTemplate(
    platform: IPlatform,
    templateRepoOwner: string,
    templateRepo: string,
    nameOfNewRepo: string,
  ) {
    await axios.post(
      `${GITHUB_API_URL}/repos/${templateRepoOwner}/${templateRepo}/generate`,
      { owner: platform.owner, name: nameOfNewRepo, private: true },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
          Accept: 'application/vnd.github+json',
        },
      },
    );
  }

  private async getReferenceOfCreatedRepo(platform: IPlatform, repoName: string) {
    const res = await axios.get(
      `${GITHUB_API_URL}/repos/${platform.owner}/${repoName}/git/ref/heads/main`,
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
          Accept: 'application/vnd.github+json',
        },
      },
    );
    return res.data;
  }

  async createFeedbackBranch(platform: IPlatform, repoName: string) {
    const refOfRepo = await this.getReferenceOfCreatedRepo(platform, repoName);

    await axios.post(
      `${GITHUB_API_URL}/repos/${platform.owner}/${repoName}/git/refs`,
      {
        ref: 'refs/heads/feedback',
        sha: refOfRepo.object.sha,
      },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
          Accept: 'application/vnd.github+json',
        },
      },
    );
  }

  async addStudentToRepo(platform: IPlatform, repoName: string, userName: string) {
    await axios.put(
      `${GITHUB_API_URL}/repos/${platform.owner}/${repoName}/collaborators/${userName}`,
      {
        username: userName,
        permission: 'push',
      },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
          Accept: 'application/vnd.github+json',
        },
      },
    );
  }

  async loadStudentRepos(
    platform: IPlatform,
  ): Promise<{ name: string; owner: string; isTemplate: boolean }[]> {
    const res = await axios.get(`${GITHUB_API_URL}/orgs/${platform.owner}/repos`, {
      headers: {
        Authorization: `Bearer ${platform.token}`,
        Accept: 'application/vnd.github+json',
      },
    });
    return res.data
      .filter((repo: { is_template: boolean }) => !repo.is_template)
      .map((repo: { name: string; owner: { login: string }; is_template: boolean }) => ({
        name: repo.name,
        owner: repo.owner.login,
        isTemplate: repo.is_template,
      }));
  }

  async createNewPullRequest(platform: IPlatform, repoName: string) {
    const res = await axios.post(
      `${GITHUB_API_URL}/repos/${platform.owner}/${repoName}/pulls`,
      {
        title: 'feedback-pull-request',
        body: '**Please do not merge or commit on this pull request**',
        head: 'main',
        base: 'feedback',
      },
      {
        headers: {
          Authorization: `Bearer ${platform.token}`,
          Accept: 'application/vnd.github+json',
        },
      },
    );
    return res.status;
  }
}
