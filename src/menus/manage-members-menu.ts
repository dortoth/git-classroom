import type { IPlatform } from '../config/interfaces/platform.js';
import type { GitHubService } from '../services/github-service.js';
import type { GitLabService } from '../services/gitlab-service.js';
import * as iP from '../utils/inquirer-methodes.js';
import * as util from '../utils/utils.js';
import type { MainMenu } from './main-menu.js';

export class ManageMembersMenu {
  private menu!: MainMenu;

  constructor(
    private readonly hubService: GitHubService,
    private readonly labService: GitLabService,
    private readonly utils: util.Utils,
  ) {}

  setMainMenu(menu: MainMenu) {
    this.menu = menu;
  }

  async manageMembers(platform: IPlatform) {
    console.clear();
    await this.utils.runActionMenu(
      [
        { name: 'List classroom members', value: () => this.listClassroomMembers(platform) },
        {
          name: 'Create a classroom invitation',
          value: () => this.createClassroomInvitation(platform),
        },
        { name: 'Remove a classroom member', value: () => this.removeClassroomMember(platform) },
        { name: 'Return to Main Menu', value: () => this.menu.openClassroomMenu(platform) },
      ],
      () => this.menu.openClassroomMenu(platform),
      () => this.manageMembers(platform),
    );
  }

  private async returnOrExit(platform: IPlatform) {
    await this.utils.askReturnOrExit(() => this.manageMembers(platform), 'Manage Members Menu');
  }

  private async listClassroomMembers(platform: IPlatform) {
    try {
      const [member, admin] = await this.hubService.listOrgaMembers(platform);
      console.clear();
      const table = new util.Table();
      table.addColumn('Username');
      table.addColumn('Role');
      member.forEach((m) => table.addRow([m.name, 'Student']));
      admin.forEach((a) => table.addRow([a.name, 'Teacher']));
      console.log(table.render());
      console.log('\n');
    } catch (error) {
      this.utils.logError(error);
      await this.utils.wait(3000);
      console.clear();
      return this.menu.openClassroomMenu(platform);
    }
    await this.returnOrExit(platform);
  }

  private async createClassroomInvitation(platform: IPlatform) {
    console.clear();
    const roles =
      platform.provider === 'GitLab'
        ? [
            { name: 'Student', value: '30' },
            { name: 'Co Teacher', value: '40' },
            { name: 'Teacher', value: '50' },
          ]
        : [
            { name: 'Student', value: 'direct_member' },
            { name: 'Teacher', value: 'admin' },
          ];

    const { role } = await util.inquirer.prompt(
      iP.rawList('role', 'Please enter which role the new member should have.', [
        ...roles,
        { name: 'Return to menu', value: 'back' },
      ]),
    );

    if (role === 'back') {
      await this.menu.openClassroomMenu(platform);
      return;
    }

    const emailAnswer = await util.inquirer.prompt(
      iP.input(
        'email',
        'Please enter the email(s) of the new member(s).\n If you want to add more than one person, please separate them by commas!\n',
      ),
    );
    const emails = emailAnswer['email'].split(',').map((e: string) => e.trim());

    for (const email of emails) {
      try {
        await this.hubService.createNewInvitation(platform, email, role);
        console.log(`Invitation sent to ${email}.`);
      } catch (error) {
        console.log(`Invitation for ${email} failed.`);
      }
    }
    await this.returnOrExit(platform);
  }

  private async removeClassroomMember(platform: IPlatform) {
    console.clear();
    let users: { name: string; role: string }[];
    try {
      const [members, admins] = await this.hubService.listOrgaMembers(platform);
      users = [...members, ...admins];
    } catch (error) {
      this.utils.logError(error);
      await this.returnOrExit(platform);
      return;
    }

    if (users.length === 0) {
      console.log('Sorry, there are no members in your organisation.');
      await this.returnOrExit(platform);
      return;
    }

    const { deleteUsers } = await util.inquirer.prompt<{ deleteUsers: string[] }>(
      iP.checkbox(
        'deleteUsers',
        'Please select the user(s) you want to remove. (Space = select, Enter = confirm)',
        users.map((u) => u.name),
      ),
    );

    for (const username of deleteUsers) {
      try {
        await this.hubService.removeUserFromOrg(platform, username);
        console.log(`${username} was removed.`);
      } catch (error) {
        console.log(`Removing ${username} failed.`);
        this.utils.logError(error);
      }
    }

    await this.returnOrExit(platform);
  }
}
