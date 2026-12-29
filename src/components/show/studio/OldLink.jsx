/* ====================================================================
   THE LINK THAT SOMEBODY STILL HAS
   --------------------------------------------------------------------
   Whoever has been turned away can come back with the same link, if only
   with another browser. So this is the moment to offer a new one: nobody
   gets in with the old one any more, and whoever is in stays in. The same
   goes for the picture's link, if it has been let go somewhere.
   ==================================================================== */

import { RefreshCw, X } from "lucide-react";
import { useI18n } from "../../../i18n/I18nProvider.jsx";
import { Button, IconButton } from "../../ui.jsx";
import { Fold, Notice } from "./pieces.jsx";

/**
 * @param {object} props
 * @param {"guest"|"helper"|"picture"} props.kind whose link it is
 * @param {?{name?: ?string, says?: string, made?: boolean}} props.gone who has been sent away (`name: null` = several at
 *   once), or what there is to say instead (a text's key); `made` = there is a new link since. null = nothing has
 *   happened, or there is nothing more to say about it
 * @param {object} props.room of the show
 * @param {(gone: ?object) => void} props.onChange
 */
export default function OldLink({ kind, gone, room, onChange }) {
  const { t } = useI18n();
  const { name, made, says = name ? "links.still" : "links.stillAll" } = gone ?? {};
  return (
    <div role="status">
      <Fold open={!!gone} className="pb-4">
        <Notice
          action={
            <span className="flex items-center gap-1">
              {!made && (
                <Button
                  type="button"
                  variant="outline"
                  className="px-3 py-2 text-sm"
                  onClick={() => {
                    room.renew(kind);
                    onChange({ made: true });
                  }}
                >
                  <RefreshCw size={15} /> {t("show.studio.links.new")}
                </Button>
              )}
              <IconButton
                type="button"
                label={t("common.close")}
                className="text-current!"
                onClick={() => onChange(null)}
              >
                <X size={16} />
              </IconButton>
            </span>
          }
        >
          {gone && t(`show.studio.${made ? `links.${kind}.done` : says}`, { name })}
        </Notice>
      </Fold>
    </div>
  );
}
