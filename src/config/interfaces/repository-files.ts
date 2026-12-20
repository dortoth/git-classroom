export interface IRepoFile {
  name: string;
  path: string;
  type: 'file' | 'dir';
  sha?: string;
}
