export type DeploymentChoice = {
  id: string;
  jurisdiction: string;
  epoch: string;
  freeze: string[];
  authorities: string[];
  policy: string;
};
export const methods = {
  open_case_and_freeze: "Open case and freeze",
  open_case: "Open case",
  freeze: "Freeze account",
  unfreeze: "Release specific hold",
  clawback: "Claw back assets",
  close_case: "Close case",
} as const;
export type Method = keyof typeof methods;
export type OfficerRequest = {
  contract: string;
  method: Method;
  officer: string;
  caseId: string;
  authority: string;
  commitment: string;
  subjects: string;
  holdId: string;
  amount: string;
};
export type Prepared = {
  xdr: string;
  hash: string;
  contract: string;
  policy: string;
  rpcUrl: string;
};
