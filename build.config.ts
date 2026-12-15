import { defineBuildConfig } from 'unbuild'

export default defineBuildConfig({
  entries: ['src/index', 'src/nuxt'],
  declaration: 'node16',
  clean: true,
  rollup: {
    emitCJS: false,
    // page-flip (MIT, see THIRD-PARTY.md) ships no usable module entry, so it
    // is bundled. It is the only runtime code that is not ours.
    inlineDependencies: ['page-flip'],
  },
  externals: ['@nuxt/kit', '@nuxt/schema', 'nuxt', '@revenexx/storage-pdf-viewer'],
})
