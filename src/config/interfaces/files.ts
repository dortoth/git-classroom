export interface IFileChange {
  path: string;
  message: string;
  content: string;
  sha?: string;
}
