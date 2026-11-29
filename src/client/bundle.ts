/**
 * Explicit barrel for the browser bundle.
 *
 * The bundle is compiled to an IIFE. esbuild turns a module's exports into a
 * CommonJS-style namespace object, so the wrapper the shell loads must read
 * through that object's getters rather than assume plain properties. Naming each
 * symbol here keeps them from being shaken out, and keeps the wrapper's job to
 * one flat read.
 *
 * @module @lemonsleet/dsh-selection-assistant/client/bundle
 */
export { NS, createAssistant, dictionaries } from './index.ts'
export { hideNativeQuote, NATIVE_QUOTE_KEY, TEXT_INTERACTION_SLOT } from './native.ts'
