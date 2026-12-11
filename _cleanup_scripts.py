# cleanup helper scripts
import os
for f in [r'C:\Users\ranad\Desktop\SIH-PRG\_roo_extract.py', r'C:\Users\ranad\Desktop\SIH-PRG\_roo_extract2.py']:
    if os.path.exists(f):
        os.remove(f)
        print('removed', f)