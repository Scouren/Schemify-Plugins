import { Config } from "@remotion/cli/config";

// Footage is served from public/ (symlinks to the recordings, kept out of git).
Config.setVideoImageFormat("jpeg");
Config.setJpegQuality(92);
Config.setConcurrency(4);
