import * as util from '../utils/utils.js';
import type { GitHubService } from '../services/github-service.js';
import type { GitLabService } from '../services/gitlab-service.js';
import type { MainMenu } from '../menus/main-menu.js';
import { TokenManagement } from './token-management.js';
import * as iP from '../utils/inquirer-methodes.js';
import { GITHUB_LOGIN, GITLAB_LOGIN, KEYRING_SERVICE, PLATFORM_LOGINS } from '../config/config.js';
import { Entry } from '@napi-rs/keyring';
import type { ILogin } from '../config/interfaces/login.js';
import type { IPlatform } from '../config/interfaces/platform.js';

export class Login {
  constructor(
    private readonly hubService: GitHubService,
    private readonly labService: GitLabService,
    private readonly utils: util.Utils,
    private readonly menu: MainMenu,
    private readonly tokenManagement: TokenManagement,
  ) {}

  async startProgram() {
    this.utils.renderBanner('Welcome to', {
      font: 'block',
      align: 'center',
      colors: ['red'],
    });

    await this.utils.wait(2000);
    console.clear();

    this.utils.renderBanner('Schnurrbertos' + "' " + '|Classroom', {
      font: 'block',
      align: 'center',
      colors: ['whiteBright'],
    });

    await this.utils.wait(3000);
    console.clear();

    await this.isGitInstalled();
  }

  private async isGitInstalled() {
    try {
      await util.execa`git --version`;
    } catch {
      console.log('Sorry you need Git to run this application. Please install it.');
      console.log('You can find it at: https://git-scm.com/install/');
      util.spinner.fail('Please try again when installed!');
      await this.utils.wait(3000);
      process.exit(1);
    }
    this.continueProcess();
  }

  private continueProcess() {
    util.inquirer
      .prompt(iP.input('proceed', 'Would you like to continue with the login? Press enter.'))
      .then(async () => {
        try {
          await this.loginProcess();
        } catch {
          console.log('Something went wrong...');
          util.spinner.fail('Please try again!');
          process.exit(1);
        }
      })
      .catch((error) => {
        if (util.isPromptCancel(error)) return this.utils.exitApplication();
        this.utils.logError(error);
      });
  }

  private async loginProcess() {
    console.clear();

    try {
      const answer = await util.inquirer.prompt(
        iP.rawList('loginOptions', 'With which platform would you like to login?', [
          { name: 'GitHub', value: 'GitHub' },
          { name: 'GitLab', value: 'GitLab' },
          { name: 'Nothing', value: 'Nothing' },
        ]),
      );

      const provider = answer['loginOptions'];
      const platformLogins = PLATFORM_LOGINS[provider];

      if (!platformLogins) {
        console.log('Sorry we only support these two platforms.');
        process.exit(0);
      }

      util.spinner.start('Started login process...');
      const existingToken = await this.tokenManagement.doesTokenExist(platformLogins);

      if (existingToken) {
        util.spinner.succeed('Login successful');
        await this.menu.openMainMenu(existingToken);
      } else {
        await this.loginGitHubOrLab(platformLogins);
      }
    } catch (error) {
      if (util.isPromptCancel(error)) return this.utils.exitApplication();
      this.utils.logError(error);
    }
  }

  async loginGitHubOrLab(platformLogins: ILogin) {
    let token = '';
    let platform: IPlatform;
    try {
      if (platformLogins === GITHUB_LOGIN) {
        const data = await this.hubService.githubLoginApi();
        const userCode = data.user_code;
        const deviceCode = data.device_code;
        const expiresIn = data.expires_in;
        util.spinner.info();
        console.log('Please go to ' + data.verification_uri + ' and enter your Code ' + userCode);

        token = await this.tokenManagement.pollForToken(platformLogins, deviceCode, expiresIn);

        platform = {
          provider: 'GitHub',
          token: token,
        };
        new Entry(KEYRING_SERVICE, 'github_token').setPassword(token);
      } else {
        const data = await this.labService.gitlabLoginApi();
        const deviceCode = data.device_code;
        const userCode = data.user_code;
        const verificationUri = data.verification_uri;
        const expiresIn = data.expires_in;

        util.spinner.info();
        console.log('Please go to ' + verificationUri + ' and enter your Code ' + userCode);

        token = await this.tokenManagement.pollForToken(platformLogins, deviceCode, expiresIn);
        new Entry(KEYRING_SERVICE, 'gitlab_token').setPassword(token);

        platform = {
          provider: 'GitLab',
          token: token,
        };
      }

      util.spinner.start('Menu is loading...');
      try {
        util.spinner.succeed('Login successful.');
        await this.menu.openMainMenu(platform);
      } catch (error) {
        if (util.isPromptCancel(error)) throw error;
        console.log('Something went wrong...');
        util.spinner.fail('Please try again!');
        process.exit(1);
      }
    } catch (error) {
      if (util.isPromptCancel(error)) throw error;
      this.utils.logError(error);
    }
  }
}
