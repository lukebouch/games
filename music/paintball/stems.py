from song import *
import render
from render import PRE, LV

class Loop(Song):
    def __init__(s,bpm,beats,bars): super().__init__(bpm,beats,bars,9+PRE)
    def T(s,bar,beat=0): return PRE+(bar*s.beats+beat)*s.spb

def finish(s,name,stems,end,lv=LV):
    render.finish(s.len,name,stems,end,lv)
