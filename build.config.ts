import { defineBuildConfig } from 'unbuild'

export default defineBuildConfig({
  entries: ['src/index', 'src/nuxt'],
  declaration: 'node16',
  clean: true,
  rollup: {
    emitCJS: false,
  },
  externals: ['@nuxt/kit', '@nuxt/schema', 'nuxt', '@revenexx/storage-pdf-viewer'],
})
