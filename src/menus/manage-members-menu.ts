import type { IPlatform } from '../config/interfaces/platform.js';
import type { IService } from '../config/interfaces/service.js';
import * as iP from '../utils/inquirer-methodes.js';
import * as util from '../utils/utils.js';
import type { MainMenu } from './main-menu.js';

export class ManageMembersMenu {
  private menu!: MainMenu;

  constructor(private readonly utils: util.Utils) {}

  setMainMenu(menu: MainMenu) {
    this.menu = menu;
  }

  async manageMembers(platform: IPlatform, service: IService) {
    console.clear();
    await this.utils.runActionMenu(
      [
        {
          name: 'List classroom members',
          value: () => this.listClassroomMembers(platform, service),
        },
        {
          name: 'Create a classroom invitation',
          value: () => this.createClassroomInvitation(platform, service),
        },
        {
          name: 'Remove a classroom member',
          value: () => this.removeClassroomMember(platform, service),
        },
        {
          name: 'Return to Main Menu',
          value: () => this.menu.openClassroomMenu(platform, service),
        },
      ],
      () => this.menu.openClassroomMenu(platform, service),
      () => this.manageMembers(platform, service),
    );
  }

  private async returnOrExit(platform: IPlatform, service: IService) {
    await this.utils.askReturnOrExit(
      () => this.manageMembers(platform, service),
      'Manage Members Menu',
    );
  }

  private async listClassroomMembers(platform: IPlatform, service: IService) {
    try {
      const member = await service.listOrgaMembers(platform);
      const admin = await service.listOrgaAdmins(platform);
      console.clear();
      const table = new util.Table({ head: ['Username', 'Role'], style: { head: ['magenta'] } });
      member.forEach((m) => table.push([m.name, 'Student']));
      admin.forEach((a) => {
        if (platform.provider === 'GitHub') {
          table.push([a.name, 'Teacher']);
        } else {
          table.push([a.name, a.role === 'co-teacher' ? 'Co Teacher' : 'Main Teacher (Admin)']);
        }
      });
      console.log(table.toString());
      console.log('\n');
    } catch (error) {
      this.utils.logError(error);
      await this.utils.wait(3000);
      console.clear();
      return this.menu.openClassroomMenu(platform, service);
    }
    await this.returnOrExit(platform, service);
  }

  private async createClassroomInvitation(platform: IPlatform, service: IService) {
    console.clear();
    const roles =
      platform.provider === 'GitLab'
        ? [
            { name: 'Student', value: '10' },
            { name: 'Co Teacher', value: '40' },
            { name: 'Main Teacher (Admin)', value: '50' },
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
      await this.menu.openClassroomMenu(platform, service);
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
        await service.createNewInvitation(platform, email, role);
        console.log(util.colors.green(`Invitation sent to ${email}.`));
      } catch (error) {
        console.log(util.colors.red(`Invitation for ${email} failed.`));
      }
    }
    await this.returnOrExit(platform, service);
  }

  private async removeClassroomMember(platform: IPlatform, service: IService) {
    console.clear();
    let users: { name: string; userId?: number; role: string }[];
    try {
      const members = await service.listOrgaMembers(platform);
      const admins = await service.listOrgaAdmins(platform);
      users = [...members, ...admins];
    } catch (error) {
      this.utils.logError(error);
      await this.returnOrExit(platform, service);
      return;
    }

    if (users.length === 0) {
      console.log(util.colors.red('Sorry, there are no members in your organisation.'));
      await this.returnOrExit(platform, service);
      return;
    }

    const { deleteUsers } = await util.inquirer.prompt<{
      deleteUsers: { name: string; userId?: number; role: string }[];
    }>(
      iP.checkbox(
        'deleteUsers',
        'Please select the user(s) you want to remove. (Space = select, Enter = confirm)',
        users.map((u) => ({ name: u.name, value: u })),
      ),
    );

    for (const user of deleteUsers) {
      try {
        await service.removeUserFromOrg(
          platform,
          platform.provider === 'GitLab' && user.userId ? user.userId : user.name,
        );
        console.log(util.colors.green(`${user.name} was removed.`));
      } catch (error) {
        console.log(util.colors.red(`Removing ${user.name} failed.`));
        this.utils.logError(error);
      }
    }

    await this.returnOrExit(platform, service);
  }
}
