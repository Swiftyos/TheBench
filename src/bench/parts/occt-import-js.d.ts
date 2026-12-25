declare module "occt-import-js" {
  export type OcctMesh = {
    name?: string;
    color?: number[];
    attributes?: { position?: { array: ArrayLike<number> } };
    index?: { array: ArrayLike<number> };
  };
  export type OcctResult = { success: boolean; meshes: OcctMesh[]; root?: { name?: string } };
  export type OcctOptions = { locateFile?: (path: string) => string };
  export type Occt = { ReadStepFile: (bytes: Uint8Array, params?: null) => OcctResult };
  export default function occtimportjs(options?: OcctOptions): Promise<Occt>;
}
