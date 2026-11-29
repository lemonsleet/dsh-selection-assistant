/**
 * Suppression of the shell's own selection affordances.
 *
 * The shell offers its own "quote this passage" button through the keyed
 * `conversation.chat.text-interaction` slot, under the key `quote`. This plugin
 * offers the same action as the first button of its bubble — and the two used to
 * appear together, so a selection produced two quote buttons a few pixels apart
 * that did the same thing.
 *
 * A keyed slot has one occupant per key, and registering an occupied key replaces
 * that occupant. That is the supported way to remove it: the shell's cell is
 * *replaced* rather than the plugin that owns it being switched off, so everything
 * else that plugin provides keeps working.
 *
 * This is deliberately the smallest possible component: an empty cell, so the
 * surface still receives its dispatch and simply draws nothing.
 *
 * @module @lemonsleet/dsh-selection-assistant/client/native
 */

/**
 * The shape of the slot service this module needs.
 *
 * Structural rather than imported: the shell's slot types are enormous and this
 * file uses two of their members. A narrow local type also states exactly how
 * much of the shell this plugin depends on.
 */
export interface SlotService {
  inject(key: string, callback: () => (() => void) | void): () => void
  register(options: {
    readonly name: string
    readonly key: string
    readonly id: string
  }, component: () => null): () => void
}

/** The keyed slot the shell renders its own text interactions into. */
export const TEXT_INTERACTION_SLOT = 'conversation.chat.text-interaction'

/**
 * The key the shell's own quote button occupies.
 *
 * Hard-coded on purpose: it is the shell's public key name, and a configurable
 * value would only invite a typo that silently brings the duplicate button back.
 */
export const NATIVE_QUOTE_KEY = 'quote'

/**
 * Replace the shell's quote cell with an empty one.
 *
 * Registered through `inject` rather than `register` directly so the replacement
 * is installed whether or not the shell has declared the slot yet — the shell's
 * own entry and this plugin load in an order that is not guaranteed.
 *
 * Failure is swallowed deliberately. Removing a duplicate button is cosmetic; the
 * panel is not. A throw here would propagate out of `apply` and take the whole
 * plugin down, which would trade "two quote buttons" for "no assistant at all" —
 * a strictly worse outcome, and one the reader could not diagnose.
 *
 * @param slots - the slot service.
 * @returns nothing; the registration lives as long as the caller's fiber.
 */
export function hideNativeQuote(slots: SlotService): void {
  try {
    slots.inject(TEXT_INTERACTION_SLOT, () => slots.register({
      name: TEXT_INTERACTION_SLOT,
      key: NATIVE_QUOTE_KEY,
      id: 'selection-assistant:quote',
    }, () => null))
  } catch (error) {
    // Reported rather than swallowed silently, so a future shell change that
    // breaks the replacement is visible instead of just re-duplicating the button.
    console.warn('[selection-assistant] could not hide the native quote button', error)
  }
}
