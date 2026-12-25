# growing up again, with the exact stiffness of the full wall
cd /home/claude/fold/open; export OMP_WAIT_POLICY=active ZIG=70 KB=5 PEEL0=.47 PEELW=.10 TAB=$PWD/k7.tab BK=.35 BK1=.35 KC=.03 HF=.0058 SELF=.0058
FRM=${FRM:-48} python3 ogrow.py w20.npz g21 11 > g21.txt 2>&1
