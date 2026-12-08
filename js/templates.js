/* Ready-made routine templates. Users can pick which tasks to include before applying. */
const ALLDAYS = [1,1,1,1,1,1,1], WEEKDAYS = [0,1,1,1,1,1,0];
const TEMPLATES = [
  { id: "student", name: "Student Routine", icon: "🎓", desc: "Classes, study blocks and a healthy balance.", tasks: [
    { name: "Wake up and make the bed", time: "06:30", category: "Personal", days: ALLDAYS },
    { name: "Breakfast", time: "07:15", category: "Health", days: ALLDAYS },
    { name: "Attend classes", time: "09:00", category: "Study", days: WEEKDAYS },
    { name: "Self-study (2 hours)", time: "16:00", category: "Study", days: ALLDAYS, notes: "Revise today's lectures" },
    { name: "Exercise or sports", time: "18:30", category: "Fitness", days: ALLDAYS },
    { name: "Plan tomorrow", time: "21:30", category: "Personal", days: ALLDAYS },
    { name: "Sleep by 11 PM", time: "23:00", category: "Health", days: ALLDAYS } ] },
  { id: "morning", name: "Morning Routine", icon: "🌅", desc: "Start every day with energy and focus.", tasks: [
    { name: "Wake up early", time: "05:30", category: "Personal", days: ALLDAYS },
    { name: "Drink a glass of water", time: "05:35", category: "Health", days: ALLDAYS },
    { name: "Stretch or light exercise", time: "05:45", category: "Fitness", days: ALLDAYS },
    { name: "Meditate (10 minutes)", time: "06:15", category: "Mindfulness", days: ALLDAYS },
    { name: "Healthy breakfast", time: "07:00", category: "Health", days: ALLDAYS },
    { name: "Review today's plan", time: "07:30", category: "Work", days: ALLDAYS } ] },
  { id: "fitness", name: "Fitness Routine", icon: "💪", desc: "Training, nutrition and recovery.", tasks: [
    { name: "Workout", time: "07:00", category: "Fitness", days: [0,1,1,1,1,1,0], notes: "Push, pull, legs split" },
    { name: "Run or walk (5 km)", time: "06:00", category: "Fitness", days: [0,1,0,1,0,1,1] },
    { name: "Protein-rich meal", time: "13:00", category: "Health", days: ALLDAYS },
    { name: "Drink 3 litres of water", category: "Health", days: ALLDAYS },
    { name: "Stretch and recover", time: "21:00", category: "Fitness", days: ALLDAYS },
    { name: "Sleep 7-8 hours", time: "22:30", category: "Health", days: ALLDAYS } ] },
  { id: "productivity", name: "Productivity Routine", icon: "🚀", desc: "Deep work, planning and reflection.", tasks: [
    { name: "Plan top 3 priorities", time: "08:30", category: "Work", days: ALLDAYS },
    { name: "Deep work block (2 hours)", time: "09:00", category: "Work", days: WEEKDAYS },
    { name: "Clear inbox and messages", time: "13:30", category: "Work", days: WEEKDAYS },
    { name: "Learn a new skill (30 minutes)", time: "17:00", category: "Study", days: ALLDAYS },
    { name: "Digital sunset (no screens)", time: "22:00", category: "Mindfulness", days: ALLDAYS },
    { name: "Daily review", time: "21:00", category: "Personal", days: ALLDAYS } ] },
  { id: "study", name: "Study Routine", icon: "📚", desc: "Focused blocks with revision built in.", tasks: [
    { name: "Study block 1 (90 minutes)", time: "08:00", category: "Study", days: ALLDAYS },
    { name: "Study block 2 (90 minutes)", time: "11:00", category: "Study", days: ALLDAYS },
    { name: "Practice problems", time: "15:00", category: "Study", days: ALLDAYS },
    { name: "Revise notes", time: "19:30", category: "Study", days: ALLDAYS },
    { name: "Weekly mock test", time: "10:00", category: "Study", days: [1,0,0,0,0,0,0] },
    { name: "Phone away while studying", category: "Mindfulness", days: ALLDAYS } ] },
  { id: "custom", name: "Custom Routine", icon: "✨", desc: "Start with an empty list and build your own.", tasks: [] },
];
