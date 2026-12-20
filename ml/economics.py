"""Editable illustrative unit economics; no real gift data used."""
from pathlib import Path
import json,math
from decimal import Decimal,ROUND_HALF_UP
root=Path(__file__).resolve().parents[1]
a=json.loads((root/'docs/assumptions.json').read_text())
def scenario(rate,amount,hosting):
    gifts=round(a['cards']*a['guestsPerCard']*rate)
    fee=float((Decimal(str(amount))*Decimal(str(a['percentFee']))+Decimal(str(a['fixedFeeRM']))).quantize(Decimal('.01'),rounding=ROUND_HALF_UP))
    per=amount*(1-a['reversalFraction'])-fee-a['variableCostPerGiftRM']
    return dict(completion=rate,completed=gifts,grossRM=round(gifts*amount,2),feesRM=round(gifts*fee,2),estimatedRemainderRM=round(per*gifts-hosting,2),hostingRM=hosting,breakEven=None if per<=0 else math.ceil(hosting/per),actualFundsRM=0)
paid=a['paidHostingUSD']*a['exchangeRateRMperUSD']
out={'assumptions':a,'free':[scenario(r,a['typicalAmountRM'],a['hostingRM']) for r in a['completionScenarios']],'paidSensitivity':[scenario(r,a['typicalAmountRM'],paid) for r in a['completionScenarios']],'amountSensitivity':[scenario(.2,m,0) for m in [5,10,20,40,100]]}
(root/'docs/economics-output.json').write_text(json.dumps(out,indent=2))
print(json.dumps(out,indent=2))
