const artifacts = {
  benin_bronze_head: {
    label: "benin_bronze_head",
    slug: "benin-bronze-head",
    name: "Benin Bronze Head",
    redirectUrl: "/artifacts/benin-bronze-head"
  },
  nok_terracotta_figure: {
    label: "nok_terracotta_figure",
    slug: "nok-terracotta-figure",
    name: "Nok Terracotta Figure",
    redirectUrl: "/artifacts/nok-terracotta-figure"
  },
  calabash: {
    label: "calabash",
    slug: "calabash",
    name: "Calabash",
    redirectUrl: "/artifacts/calabash"
  },
  adire_fabric_swatch: {
    label: "adire_fabric_swatch",
    slug: "adire-fabric-swatch",
    name: "Adire Fabric Swatch",
    redirectUrl: "/artifacts/adire-fabric-swatch"
  },
  unknown: {
    label: "unknown",
    slug: "unknown",
    name: "Unknown",
    redirectUrl: "/artifacts/unknown"
  }
};

const allowedLabels = Object.keys(artifacts);

function getArtifactByLabel(label) {
  return artifacts[label] || artifacts.unknown;
}

module.exports = {
  artifacts,
  allowedLabels,
  getArtifactByLabel
};
