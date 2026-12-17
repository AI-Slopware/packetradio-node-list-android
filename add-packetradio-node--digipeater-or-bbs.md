---
name: Add Packetradio Node, Digipeater or BBS
about: Add Packetradio Node, Digipeater or BBS
title: Add Packetradio Node, Digipeater or BBS
labels: ''
assignees: andreaspeters

---

# Name of your Node

NODENAME=DB0ABC

# Maidenhead Locator
LOCATOR=JO43US

# For each port, set variables 
# FREQ_{port} - The frequency the port runs at (integer in Hz)
# MODE_{port} - Mode of this port (eg. AX.25, IL2P)
# BAUD_{port} - The communication speed (eg. 300, 1200, 9600)
# TYPE_{port} - Port type (eg. RF, Internet)
# MOD_{port} - Modulation for the port (eg. AFSK)

# two examples

FREQ_UHF=432675000
MODE_UHF=AX.25
BAUD_UHF=9600
TYPE_UHF=RF
MOD_UHF=FSK

FREQ_VHF=144950000
MODE_VHF=AX.25
BAUD_VHF=1200
TYPE_VHF=RF
MOD_VHF=AFSK

