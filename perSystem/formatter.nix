{
  perSystem = {
    config,
    pkgs,
    ...
  }: {
    treefmt = {
      projectRootFile = "flake.nix";

      programs.alejandra.enable = true;
      programs.prettier.enable = true;

      settings.global.excludes = [
        "*.lock"
        ".gitattributes"
        ".gitignore"
        "resources/*"
        "dojo/content/*"
      ];
    };

    formatter = config.treefmt.build.wrapper;
  };
}
