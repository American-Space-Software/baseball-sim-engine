interface SimVersion {
    version: number;
    hash: string;
}
declare class SimVersionService {
    private readonly games;
    private readonly rootDir;
    generate(): SimVersion;
    read(): SimVersion | undefined;
    private getPitchEnvironment;
    private hashGame;
    private hash;
    private readPackageJson;
    private writePackageJson;
    private getPackageJsonPath;
}
export type { SimVersion };
export { SimVersionService };
