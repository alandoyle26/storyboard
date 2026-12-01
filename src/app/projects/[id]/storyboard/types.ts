export type StoryboardScreen = {
  id: string;
  routePath: string;
  filePath: string;
  kind: string;
  title: string | null;
  caption: string | null;
  screenshotUrl: string | null;
  renderStatus: string;
  renderError: string | null;
};

export type StoryboardEdge = {
  id: string;
  fromScreenId: string;
  toScreenId: string | null;
  kind: string;
  label: string | null;
  sourceFile: string | null;
  sourceLine: number | null;
};

export type StoryboardProject = {
  id: string;
  repoFullName: string;
  commitSha: string | null;
  status: string;
  isPublic: boolean;
};
