#!/bin/bash
# the whole life of the newborn, one line of computation: out of the gel, then growing up
cd /home/claude/fold/open; export OMP_WAIT_POLICY=active ZIG=70 KB=5 PEEL0=.47 PEELW=.10 TAB=$PWD/k7.tab BK=.35 BK1=.35 KC=.03 HF=.0058 SELF=.0058
START=p7.npz LIFT=.014 XMAX=.259 PMAX=4.5 T0=3.0 TE=1.4 python3 oway.py k7.npz w20 .05 6 .215 .35 > w20.txt 2>&1
FRM=${FRM:-48} python3 ogrow.py w20.npz g20 11 > g20.txt 2>&1
