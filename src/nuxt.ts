/**
 * Nuxt module: registers `<rx-flipbook>` in the browser and tells Vue that it
 * is a custom element.
 *
 *   export default defineNuxtConfig({ modules: ['@revenexx/storage-pdf-viewer/nuxt'] })
 */
import { addPluginTemplate, defineNuxtModule } from '@nuxt/kit'
import type { NuxtModule } from '@nuxt/schema'

const module: NuxtModule = defineNuxtModule({
  meta: { name: '@revenexx/storage-pdf-viewer' },
  setup(_options, nuxt) {
    const compilerOptions = nuxt.options.vue.compilerOptions
    const before = compilerOptions.isCustomElement
    compilerOptions.isCustomElement = (tag: string): boolean => tag === 'rx-flipbook' || Boolean(before?.(tag))

    addPluginTemplate({
      filename: 'rx-flipbook.client.mjs',
      mode: 'client',
      getContents: () => [
        'import { defineNuxtPlugin } from \'#app\'',
        'import { register } from \'@revenexx/storage-pdf-viewer\'',
        'export default defineNuxtPlugin(() => register())',
      ].join('\n'),
    })
  },
})

export default module
