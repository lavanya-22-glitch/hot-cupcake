// Alerts inbox: every nudge that has fired, newest first.
import { h } from '../dom.js';
import { topBar, emptyState } from '../components.js';
import { actions } from '../../state.js';
import { navigate } from '../../core/router.js';

export function renderInbox(ctx) {
  const { inbox } = ctx.state;
  if (inbox.some((n) => !n.read)) queueMicrotask(actions.markInboxRead);
  if (!inbox.length) {
    return h('div', { class: 'screen' }, topBar({ title: 'Alerts' }),
      emptyState('No alerts yet', 'Pool alerts for weak mess days and exam-night kits land here. Try the demo clock in Profile.', { route: 'profile', label: 'Open demo clock' }, 'bell'));
  }
  return h('div', { class: 'screen inbox' },
    topBar({ title: 'Alerts' }),
    inbox.map((n) => h('div', { class: `notice ${n.type} ${n.read ? '' : 'unread'}` },
      h('div', { class: 'notice-time' }, new Date(n.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })),
      h('strong', {}, n.title),
      h('p', {}, n.body),
      n.action ? h('button', { class: 'btn small primary', onclick: () => navigate(n.action.route) }, n.action.label) : null)));
}
