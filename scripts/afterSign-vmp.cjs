const { runVmpSign } = require('./afterPack-vmp.cjs');

module.exports = async function afterSign(context) {
  runVmpSign(context, 'afterSign');
};
