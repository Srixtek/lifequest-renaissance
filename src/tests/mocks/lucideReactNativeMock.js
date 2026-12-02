const React = require('react');
const { View } = require('react-native');

function iconStub(name) {
  return function LucideStub(props) {
    return React.createElement(View, {
      accessibilityLabel: `lucide-${name}`,
      style: { width: props.size, height: props.size },
    });
  };
}

const icons = [
  'ArrowLeft',
  'Grid3x3',
  'Star',
  'Swords',
  'Shield',
  'Sparkles',
  'Footprints',
  'HardHat',
];

module.exports = new Proxy(
  {},
  {
    get(_target, prop) {
      if (prop === '__esModule') return true;
      return iconStub(String(prop));
    },
  },
);