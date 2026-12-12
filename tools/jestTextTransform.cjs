// Like esbuild's text loader for .md and .yaml
module.exports = {
    process(source) {
        return { code: `module.exports = ${JSON.stringify(source)}` }
    },
}
