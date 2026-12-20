// für Template- UND Student-Repositories
export interface IRepository {
  name: string;
  owner: string;
  isTemplate: boolean;
  id?: number; // braucht GitLab für fast alle Projekt-Aufrufe
}
