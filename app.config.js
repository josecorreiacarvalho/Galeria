module.exports = ({ config }) => {
  const isDev = process.env.GALERIA_DEV === "1";

  return {
    ...config,
    name: isDev ? "Galeria DEV" : "Galeria",
    scheme: isDev ? "galeria-dev" : "galeria",

    android: {
      ...config.android,
      package: isDev
        ? "com.jcorreiacarvalho.galeria.dev"
        : "com.jcorreiacarvalho.galeria",
    },
  };
};