### This will check that the modifiers are applied to the right methods
import sys

from slither import Slither

slither = Slither('contracts/v2/BuildingBlocksV2.sol')

methods = {}

## Add the method signatures
for function in slither.functions:
    f_name = function.full_name

    if function.is_constructor:
        continue
    if not function.visibility in ['public', 'external']:
        continue

    base_name = f_name.split("(")[0]
    methods[base_name] = f_name

view_methods = [
    methods["countAccountClusters"],
    methods["countAccountTokens"],
    methods["getAccountCluster"],
    methods["getAccountClusters"],
    methods["getAccountTokens"],
    methods["getAccountValidity"],
    methods["getAccountVersion"],
    methods["getAccounting"],
    methods["getBalance"],
    methods["getOwner"],
    methods["getTime"],
    methods["getTokenClusters"],
    methods["getValidBalance"],
    methods["isAccountLocked"],
    methods["isAdmin"],
    methods["isAuthorisationRestricted"],
    methods["isAuthorised"],
    methods["isBeneficiary"],
    methods["isCheckingAccountsVersion"],
    methods["isDeprecated"],
    methods["isOwner"],
    methods["isTransferValid"],
    methods["isVendor"],
]

topup_methods = [
    methods["topUp"],
]

admin_account_params_methods = [
    methods["addAuthorised"],
    methods["addBeneficiary"],
    methods["addVendor"],
    methods["lockAccount"],
    methods["removeAuthorised"],
    methods["removeBeneficiary"],
    methods["removeVendor"],
    methods["unlockAccount"],
]

admin_account_clean_methods = [
    methods["cleanClusters"],
    methods["resetClusters"],
    methods["mergeTokens"],
]

admin_params_methods = [
    methods["checkAccountsVersion"],
    methods["deprecate"],
    methods["freeze"],
    methods["ignoreAccountsVersion"],
    methods["setAuthorisationRestricted"],
    methods["setTransferValidity"],
    methods["transferOwnership"],
    methods["unfreeze"],
    methods["updateTokenValidity"],
]

whitelists = {
    "only_admin()": [
        methods["spendBalance"],
        methods["reclaim"],
        # adjustDown can be called from the vendor's account
        methods["adjustDown"],
        # adjustUp can be called from a sender account or admin
        methods["adjustUp"],
        # add and remove authorised can be called whether by admins
        # or by the owner
        methods["addAuthorised"],
        methods["removeAuthorised"],
    ],
    "only_active_contract()": admin_params_methods,
    "only_open_account(address)": [
        methods["adjustDown"],
        methods["adjustUp"],
    ] + admin_account_clean_methods + admin_params_methods + admin_account_params_methods + topup_methods,
    "only_valid_account(address,uint256)": [
        methods["adjustDown"],
        methods["adjustUp"],
    ] + admin_params_methods + admin_account_params_methods + topup_methods,
}

has_errors = False

## Check the functions modifiers
for function in slither.functions:
    f_name = function.full_name

    if f_name in view_methods:
        continue
    if function.is_constructor:
        continue
    if not function.visibility in ['public', 'external']:
        continue

    modifiers = [m.full_name for m in function.modifiers]
    for modifier_key in whitelists.keys():
        if (not modifier_key in modifiers) and (not f_name in whitelists[modifier_key]):
            # If it hasn't the only_admin modifier but the only_owner, it is fine
            if modifier_key == "only_admin()" and "only_owner()" in modifiers:
                continue
            else:
                has_errors = True
                print(f'> {f_name} should be restricted with {modifier_key}')

## Check that functions call the `inc_account_version` method
for function in slither.functions:
    f_name = function.full_name

    if f_name in view_methods + admin_params_methods + admin_account_params_methods:
        continue
    if function.is_constructor:
        continue
    if not function.visibility in ['public', 'external']:
        continue

    all_calls = function.all_internal_calls()
    all_calls_name = [ f.full_name for f in all_calls ]
    if not "_inc_account_version(address)" in all_calls_name:
        has_errors = True
        print(f'> {f_name} should call _inc_account_version')

if not has_errors:
    print("All seems to be in order!")
else:
    sys.exit(1)
