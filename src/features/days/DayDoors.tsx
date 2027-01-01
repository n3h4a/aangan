import { BookOpen, CalendarDays, Images, ChevronRight } from "lucide-react";
import "./doors.css";
export function DayDoors({
  hi,
  open,
}: {
  hi: boolean;
  open: (view: "days" | "album" | "book") => void;
}) {
  return (
    <div className="dayDoors">
      <button onClick={() => open("days")}>
        <CalendarDays />
        <span>
          {hi ? "परिवार का कैलेंडर" : "Family calendar"}
          <small>{hi ? "दिनचर्या और योजनाएँ" : "Plans & routines"}</small>
        </span>
        <ChevronRight size={16} />
      </button>
      <button onClick={() => open("album")}>
        <Images />
        <span>
          {hi ? "यादों का ऐल्बम" : "Memory album"}
          <small>{hi ? "तस्वीर और आवाज़" : "Photos & voices"}</small>
        </span>
        <ChevronRight size={16} />
      </button>
      <button className="bookDoor" onClick={() => open("book")}>
        <BookOpen />
        <span>
          {hi ? "परिवार की किताब" : "Family book"}
          <small>{hi ? "कहानियाँ और रसोई की यादें" : "Stories & recipes"}</small>
        </span>
        <ChevronRight size={16} />
      </button>
    </div>
  );
}
