import {type ReactNode} from "react";
import {type Live} from "../../live";
import {Modal} from "../../components/ui/Modal";
import {readNote,noteLimit} from "../../lib/forms";
import {type Translate} from "../../locales";
export function NoteDialog({draft,writeDraft,reflection,note,live,L,close,blocked}:{draft:string;writeDraft:(text:string)=>void;reflection:string;note:(text:string,okay?:boolean)=>void;live:Live|undefined;L:Translate;close:()=>void;blocked:ReactNode}){

return (
        <Modal
          blocked={blocked}
          title={L("noteToFamily")}
          onClose={close}
        >
          {reflection && (
            <div className="memoryContext">
              <strong>{reflection}</strong>
              {L("theQuestionStaysHereWriteOnly")}
            </div>
          )}
          <form
            className="notePaper"
            onSubmit={(e) => {
              e.preventDefault();
              const text=readNote(draft);
              if (text) note(text);
            }}
          >
            <label>
              {L("yourWords")}
              <textarea
                required
                name="note"
                maxLength={noteLimit}
                rows={4}
                value={draft}
                onChange={(e) => writeDraft(e.currentTarget.value)}
              />
            </label>
            <small>
              {noteLimit - draft.length} {L("left")}
            </small>
            <p className="whoReads">
              {live
                ? L("everyoneInThisHouseholdCanRead")
                : L("demoOnlyNotesStayInThis")}
            </p>
            {live?.notice && <p role="alert">{live.notice}</p>}
            {!draft && !reflection && (
              <div className="ideas">
                {[
                  L("iveHadMyLunch"),
                  L("imBackHome"),
                  L("thinkingOfYouAll"),
                  L("iveEatenWhatDidYouHave"),
                  L("callWhenYoureFreeNoHurry"),
                ].map((line) => (
                  <button
                    type="button"
                    key={line}
                    onClick={() => writeDraft(line)}
                  >
                    {line}
                  </button>
                ))}
              </div>
            )}
            <button
              className="primary"
              disabled={
                !draft.trim() ||
                (!!reflection &&
                  (draft.trim() === "I remember" ||
                    draft.trim() === "मुझे याद है,"))
              }
            >
              {L("saveNote")}
            </button>
          </form>
        </Modal>
);
}
