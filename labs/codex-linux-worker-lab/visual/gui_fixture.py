"""One synthetic GUI window; no user files or network."""
import pathlib
import sys
import tkinter as tk

root = tk.Tk()
root.title("Worker GUI fixture")
root.geometry("400x240+0+0")
entry = tk.Entry(root, font=("Sans", 14))
entry.place(x=30, y=40, width=300, height=36)
status = tk.Label(root, text="Waiting")
status.place(x=30, y=140)
def submit():
    if entry.get() == "LAB_GUI_OK":
        status.configure(text="LAB_GUI_OK")
        pathlib.Path(sys.argv[1]).write_text("LAB_GUI_OK")
tk.Button(root, text="Submit fixture", command=submit).place(x=30, y=95, width=160, height=36)
# Do not announce readiness until the window is mapped and input focus is set.
root.update_idletasks()
root.update()
entry.focus_force()
root.update()
pathlib.Path(sys.argv[1]).with_name("ready").touch()
root.mainloop()
