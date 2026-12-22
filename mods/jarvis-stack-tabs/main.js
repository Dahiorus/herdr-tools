// Onglets nommés d'une pile : props { stack: "<id>", labels: { "<id enfant>": "Nom" } }.
import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { layout, props, run, theme } from "herdr";

const find = (node, id) => node?.id === id ? node : (node?.children ?? []).reduce((hit, child) => hit ?? find(child, id), null);

export default class StackTabs extends View {
  render() {
    const t = theme(), { stack, labels } = props() ?? {}, node = find(layout(), stack);
    return h_flex().size_full().px(8).gap(4).items_center().bg(t.chrome).border_b(1).border_color(t.border)
      .children((node?.children ?? []).map(({ id }) => {
        const on = node.active === id;
        return div().id(`tab-${id}`).px(9).py(3).rounded(5).text_size(12)
          .bg(on ? t.selected : t.chrome).text_color(on ? t.foreground : t.muted).hover(s => s.bg(t.hover))
          .on_click(() => run("layout.select", { stack, child: id })).child(labels?.[id] ?? id);
      }));
  }
}
