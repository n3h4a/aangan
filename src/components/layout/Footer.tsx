import {type ReactNode} from "react";
import {RotateCcw} from "lucide-react";
import {type Live} from "../../live";
import {type Popup} from "../../app/dialogs";
import {type Translate} from "../../locales";
export function Footer({live,L,installButton,offline,setPopup}:{live:Live|undefined;L:Translate;installButton:ReactNode;offline:boolean;setPopup:(popup:Popup)=>void}){

return (
        <footer className="row spread">
          <span>
            {live
              ? L("sharedTestHouseholdTimesInIst")
              : L("demoHouseholdSavedOnThisBrowser")}
          </span>
          {!live && location.pathname.startsWith("/demo/") && (
            <a href="/join/">{L("backToAangan")}</a>
          )}
          {installButton}
          {live ? (
            <a href="/join/">{L("manageHousehold")}</a>
          ) : (
            <button
              disabled={offline}
              className="link"
              onClick={() => setPopup("reset")}
            >
              <RotateCcw size={15} />
              {L("resetDemo")}
            </button>
          )}
        </footer>
);
}
