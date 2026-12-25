// Function space for Delves, the function for players to have stats and encounters. 

const { ContainerBuilder, ButtonBuilder, ButtonStyle, MessageFlags, TextDisplayBuilder, ActionRowBuilder, StringSelectMenuOptionBuilder, StringSelectMenuBuilder } = require("discord.js")
const { getCurrentFloor } = require("./getters/delve/getCurrentFloor")
const { getDelvePlayerStats } = require("./getters/delve/getDelvePlayerStats")
const { getResolve } = require("./getters/delve/getResolve")
const { getUserTags } = require("./getters/config/getUserTags")
const { getChastity } = require("./getters/chastity/getChastity")
const { getGag } = require("./getters/gag/getGag")
const { getChastityBra } = require("./getters/chastity/getChastityBra")
const { getHeavy } = require("./getters/heavy/getHeavy")
const { getMitten } = require("./getters/mitten/getMitten")
const { assignGag } = require("./setters/gag/assignGag")
const { assignChastity } = require("./setters/chastity/assignChastity")
const { assignChastityBra } = require("./setters/chastity/assignChastityBra")
const { assignHeavy } = require("./setters/heavy/assignHeavy")
const { assignMitten } = require("./setters/mitten/assignMitten")
const { modifyResolve } = require("./setters/delve/setResolve")
const { getDelveFloorState } = require("./getters/delve/getDelveFloorState")
const { markForSave } = require("./other/markForSave")
const { traceFirstParam } = require("./other/TESTS/traceFirstParam")
const { setNextDelveRoom } = require("../functions/setters/delve/setNextDelveRoom");

/*****************
 * Players will utilize their condition as returned by gags, masks, heavy bondage and the like. 
 * 
 * They can also build a stat allocation 1-20 with 120 points prior to entry with the following stats: 
 * Main
 * - Strength
 * - Dexterity
 * - Intelligence
 * - Stamina
 * Kink
 * - Dominance
 * - Submissiveness
 * - Rigger
 * - Rope Bunny
 * Affinity
 * - Latex
 * - Leather
 * - Metal
 * - Magic
 * 
 * Players will begin a delve with Resolve equal to 5 + their stamina stat. Stamina will generally be unused in skill checks, this is just for health pool. 
 * Skill checks will function on a system of 50% chance if their skill is exactly the same as the room's skill check, +/-20% for each level difference,
 * with a floor of 10% and a ceiling of 100%. Note that statspecial will modify this *after* a skill check, so actual rates may be higher or lower than expected.
 * 
 * Some floor outcomes may add inventory to a player. This inventory persists and may provide bonuses. This is the only way to receive Delve Chastity keys, which are the only way to unlock Delve chastity devices. 
 * 
 * When a player's Resolve reaches 0, they will be forced to encounter a room which terminates the Delve immediately. 
 * 
 * If a player successfully reaches thresholds in 10 floor intervals, a modifier will be applied to skill checks, to a maximum of 18 in the appropriate skill check. A player who has at least 20 in a skill will always succeed.
 */

/*************
 * Delve Rooms that can be chosen. Delve rooms will have the following properties:
 * - name: Human readable name of the room
 * - shortdesc: Simple one sentence that describes the room. 
 * - longdesc: Nuanced and flavored paragraph to describe the room.
 * - extradesc: Function which will modify the longdesc as needed. 
 * - choices: List of options with the following properties:
 *     - name: Action Name, will display on the button
 *     - shortoutcome_success: Simple one sentence describing successfully completing the action
 *     - longoutcome_success: Nuanced paragraph describing successfully completing the action
 *     - shortoutcome_failure: Simple one sentence describing failing the action
 *     - longoutcome_failure: Nuanced paragraph describing the cascade of failures in this action.
 *     - statweight: List of stats with a number corresponding to the player level. If empty, this is a default action with a 100% success rate unless statspecial provides alternatives.
 *     - statspecial: Further modifiers to statweight, which can check if the player is bound with a certain device, etc. 
 *     - successfunction: May give the player items, potentially add Resolve.
 *     - failurefunction: Generally this will reduce Resolve. May apply restraints or other things to player.
 * - weight: How likely this room is to show up
 * - weightspecial: Modify the weight by this much according to the player's condition
 * - weightforce: If undefined, this is not used. If function returns 1, this is forced as the next room, if 0, this can never roll. 
 *************/
const delveroomchoices = {
    // Special Floors
    // These floors can't normally roll except under special conditions. 
    // This is the entrance room and will always be floor 0. 
    delveentrance: {
        name: "Deepbound Palace Entrance",
        hintdesc: "BUG",
        shortdesc: "An ornate door stands in front of you, an entrance to an underground crypt and it's lined with images of restraints.",
        longdesc: "You arrive at the entrance of the Deepbound Palace. It's smooth wall is decorated by images of people wearing restraints and a mural above the door depicting several kneeling submissives around a woman sitting in a chair. She is clad with what you recognize to be a black minidress in the image. The door handle is unremarkable, but it reminds you of a handle for a flogger.",
        extradesc: (serverID, userID, text, delvedata, resolve) => { return text },
        revisitshortdesc: "You step back out of the bondage crypt and into the sunlight.",
        revisitlongdesc: "You're standing just inside the entrance to the bondage crypt. The pitter patter of the rain can be heard outside, along with the hint of light from the entrance of the Deepbound Palace. The sounds of the outdoor world are already so far away, so you might as well head back inside!",
        revisitextradesc: (serverID, userID, text, delvedata, resolve) => { return text },
        choices: [
            {
                name: "Proceed Into the Dungeon",
                shortoutcome_success: "You pull on the heavy stone door and step inside, ready for your bound adventure!.",
                longoutcome_success: "You pull on the door and walk inside. Your vision is hindered for a bit, as if you're wearing a blindfold but slowly your vision returns. The door softly shuts behind you, sealing you in and leaving you with only a hint of the outdoor light. You'll have to find another way out of this place.",
                shortoutcome_failure: "Undeterred by the obvious glitches in reality, you proceed. (Failure path, report)",
                longoutcome_failure: "Despite your senses telling you everything is wrong, you still continue forth. A sickening thought in the back of your head worries that this particular iteration of the Deepbound Palace may be cursed, but that is a problem for the developers of this place to sort out later. (Failure path, report)",
                statweight: {},
                statspecial: (serverID, userID, delvedata, resolve) => { return delvedata.stats },
                successfunction: (serverID, userID, delvedata, resolve) => { return true },
                failurefunction: (serverID, userID, delvedata, resolve) => { return true }
            }
        ],
        weight: 0,
        weightspecial: (serverID, userID, weight) => { return weight },
        weightforce: () => { return 0 },
        accentcolor: 0xFFFFFF
    },
    // This is the fallback if a room doesn't exist
    errorroom: {
        name: "Room of Pink Squares",
        hintdesc: "Bright Pink Glitchy Room BUG",
        shortdesc: "You encounter a room full of pink squares and exclamation marks. You shouldn't be here. (Bug, report!)",
        longdesc: "Gone is the dungeon aesthetic, replaced by a room full of odd looking pink squares over where objects on a table in the center of the room would be. The room is completely silent, even devoid of the sounds of your own breathing. You get the irking feeling that you really should not be here. (This is a bug, please report!)",
        extradesc: (serverID, userID, text, delvedata, resolve) => { return text },
        revisitshortdesc: "You return to the pink square room. It remains in it's dormant state and it's still unsettling.",
        revisitlongdesc: "You return to the pink square room that definitely does not belong in the Deepbound Palace. You can't detect even a hint of life or anything within these walls.",
        revisitextradesc: (serverID, userID, text, delvedata, resolve) => { return text },
        choices: [
            {
                name: "Proceed Onwards",
                shortoutcome_success: "Undeterred by the obvious glitches in reality, you proceed.",
                longoutcome_success: "Despite your senses telling you everything is wrong, you still continue forth. A sickening thought in the back of your head worries that this particular iteration of the Deepbound Palace may be cursed, but that is a problem for the developers of this place to sort out later.",
                shortoutcome_failure: "Undeterred by the obvious glitches in reality, you proceed. (Failure path, report)",
                longoutcome_failure: "Despite your senses telling you everything is wrong, you still continue forth. A sickening thought in the back of your head worries that this particular iteration of the Deepbound Palace may be cursed, but that is a problem for the developers of this place to sort out later. (Failure path, report)",
                statweight: {},
                statspecial: (serverID, userID, delvedata, resolve) => { return delvedata.stats },
                successfunction: (serverID, userID, delvedata, resolve) => { return true },
                failurefunction: (serverID, userID, delvedata, resolve) => { return true }
            }
        ],
        weight: 0,
        weightspecial: (serverID, userID, weight) => { return weight },
        weightforce: () => { return 0 },
        accentcolor: 0xFF4444
    },
    hall1: {
        name: "Long Corridor",
        hintdesc: "Echoing Corridor",
        shortdesc: "You encounter a long, empty hallway devoid of obstacles or inhabitants.",
        longdesc: "You turn a corner and encounter a long hallway, stretching so far back that the end of it is swallowed by the inky black void of darkness. The floor is plain and sturdy, while the walls textured only by the carved rock of the dungeon. Nothing is out of place and you can proeed without worry. ",
        extradesc: (serverID, userID, text, delvedata, resolve) => { return text },
        revisitshortdesc: "You return to the long, empty corridor.",
        revisitlongdesc: "You step back into the long, empty corridor. No inhabitants nor obstacles have shown up since the last time you were here. It still seems to stretch into a void infinity over the plain floor and carved rock walls.",
        revisitextradesc: (serverID, userID, text, delvedata, resolve) => { return text },
        choices: [
            {
                name: "Proceed Carefree",
                shortoutcome_success: "You step forth through the hallway, your footsteps echoing as you finally reach the exit.",
                longoutcome_success: "Despite appearances, you proceed forward through the hallway without concern. Nothing bad can possibly happen, and there doesn't appear to be any traps anyway. You almost close your eyes in blissful unawareness as you walk forward until you finally come to the exit of the hallway. Hopefully other rooms will be as simple and easy as this one!",
                shortoutcome_failure: "This cannot fail. (This is a bug, please report!)",
                longoutcome_failure: "Despite a 100% success rate, you somehow failed. (This is a bug, please report!)",
                statweight: {},
                statspecial: (serverID, userID, delvedata, resolve) => { return delvedata.stats },
                successfunction: (serverID, userID, delvedata, resolve) => { return true },
                failurefunction: (serverID, userID, delvedata, resolve) => { return true }
            }
        ],
        weight: 10,
        weightspecial: (serverID, userID, weight) => { return weight },
        weightforce: undefined,
        accentcolor: 0x0099ff
    },
    rewardchest1: {
        name: "Simple Chest Room",
        hintdesc: "Simple Room with Chest",
        shortdesc: "You step into a room with nothing but a singular chest.",
        longdesc: "You open a door that leads into a room with nothing but a singular chest in the center. It lies on top of a raised stone step, facing you with a white light casting over it. It's as if you were intended to open it... if you dare. What could possibly go wrong?",
        extradesc: (serverID, userID, text, delvedata, resolve) => { return text },
        revisitshortdesc: "You return to the room .",
        revisitlongdesc: "You return to the room with a light casting down upon the",
        revisitextradesc: (serverID, userID, text, delvedata, resolve) => { 
            if (getDelveFloorState(serverID, userID, delvedata.floor).opened) {
                return `${text} open chest. You've obtained your loot, so there's little reason for you to remain here!`
            }
            else {
                return `${text} closed chest. The chest sadly remains magically sealed now, as if it knows you passed it up before. You'll just have to find more!`
            }
        },
        choices: [
            {
                name: "Open the Chest",
                shortoutcome_success: "You walk up to the chest and carefully undo the clasp on it. It opens and reveals some loot!",
                longoutcome_success: "You walk up to the chest. The room darkens a bit as your eyes adjust to the bright light and you open the chest. It glows brightly as you peer inside and pull out some loot!",
                shortoutcome_failure: "This cannot fail. (This is a bug, please report!)",
                longoutcome_failure: "Despite a 100% success rate, you somehow failed. (This is a bug, please report!)",
                statweight: {},
                statspecial: (serverID, userID, delvedata, resolve) => { return delvedata.stats },
                successfunction: (serverID, userID, delvedata, resolve) => { 
                    delvedata.extratext = "You obtain some loot!"
                    return true
                },
                failurefunction: (serverID, userID, delvedata, resolve) => { return true }
            },
            {
                name: "Ignore it",
                shortoutcome_success: "You look at the chest and choose to ignore it. This isn't your first rodeo! Unfortunately... it had valuable treasure inside and was not a mimic.",
                longoutcome_success: "You look at the chest and it seems to stare back at you for the longest time before you turn away from it to ignore it. A soft hum can be heard as it magically locks itself from further tampering. As you stare back at it, it turns translucent for a moment and reveals loot inside. It was not a mimic. Better luck next time!",
                shortoutcome_failure: "This cannot fail. (This is a bug, please report!)",
                longoutcome_failure: "Despite a 100% success rate, you somehow failed. (This is a bug, please report!)",
                statweight: {},
                statspecial: (serverID, userID, delvedata, resolve) => { return delvedata.stats },
                successfunction: (serverID, userID, delvedata, resolve) => { return true },
                failurefunction: (serverID, userID, delvedata, resolve) => { return true }
            }
        ],
        weight: 4,
        weightspecial: (serverID, userID, weight) => { return weight },
        weightforce: undefined,
        accentcolor: 0x0099ff
    },
    rewardchest1mimic: {
        name: "Simple Chest Room",
        hintdesc: "Simple Room with Chest",
        shortdesc: "You step into a room with nothing but a singular chest.",
        longdesc: "You open a door that leads into a room with nothing but a singular chest in the center. It lies on top of a raised stone step, facing you with a white light casting over it. It's as if you were intended to open it... if you dare. What could possibly go wrong?",
        extradesc: (serverID, userID, text, delvedata, resolve) => { return text },
        revisitshortdesc: "You return to the room .",
        revisitlongdesc: "You return to the room with a light casting down upon the",
        revisitextradesc: (serverID, userID, text, delvedata, resolve) => { 
            if (getDelveFloorState(serverID, userID, delvedata.floor).opened) {
                return `${text} vestige of the toothy mimic. You shudder remembering what it did to you...`
            }
            else {
                return `${text} closed chest. The chest remains tightly sealed, but fortunately you dodged the mimic!`
            }
        },
        choices: [
            {
                name: "Open the Chest",
                shortoutcome_success: "You walk up to the chest and carefully undo the clasp on it. It opens... and immediately wraps you in tentacles as it places some restraints on you!",
                longoutcome_success: "You walk up to the chest. The room darkens a bit as you undo the clasp and... it immediately grabs you with a tentacle and pulls you inside! You fight fiercely inside despite the tentacles crawling over your body! Eventually it throws you out on the floor in front of it, a magical seal locking it back up.",
                shortoutcome_failure: "This cannot fail. (This is a bug, please report!)",
                longoutcome_failure: "Despite a 100% success rate, you somehow failed. (This is a bug, please report!)",
                statweight: {},
                statspecial: (serverID, userID, delvedata, resolve) => { return delvedata.stats },
                successfunction: (serverID, userID, delvedata, resolve) => { 
                    let extratextt = "You take 3 damage!"
                    // Decide on a restraint to equip on the player
                    let eligiblerestraints = [];
                    if (!getGag(serverID, userID, "ball")) {
                        eligiblerestraints.push("ball")
                    }
                    if (!getGag(serverID, userID, "stuff")) {
                        eligiblerestraints.push("stuff")
                    }
                    if (!getGag(serverID, userID, "tape")) {
                        eligiblerestraints.push("tape")
                    }
                    if (!getGag(serverID, userID, "glue")) {
                        eligiblerestraints.push("glue")
                    }
                    if (!getChastity(serverID, userID) && !getUserTags(serverID, userID).includes("chastity")) {
                        eligiblerestraints.push("chastitybelt")
                        if (getUserTags(serverID, userID, true).includes("chastity")) {
                            // Add two more because it's preferred.
                            eligiblerestraints.push("chastitybelt")
                            eligiblerestraints.push("chastitybelt")
                        }
                    }
                    if (!getChastityBra(serverID, userID) && !getUserTags(serverID, userID).includes("chastity")) {
                        eligiblerestraints.push("chastitybra")
                        if (getUserTags(serverID, userID, true).includes("chastity")) {
                            // Add two more because it's preferred.
                            eligiblerestraints.push("chastitybra")
                            eligiblerestraints.push("chastitybra")
                        }
                    }
                    if (!getHeavy(serverID, userID, "armbinder_latex") && !getUserTags(serverID, userID).includes("latex")) {
                        eligiblerestraints.push("armbinderlatex")
                        if (getUserTags(serverID, userID, true).includes("latex")) {
                            // Add two more because it's preferred.
                            eligiblerestraints.push("armbinderlatex")
                            eligiblerestraints.push("armbinderlatex")
                        }
                    }
                    if (!getHeavy(serverID, userID, "armbinder_leather") && !getUserTags(serverID, userID).includes("leather")) {
                        eligiblerestraints.push("armbinderleather")
                        if (getUserTags(serverID, userID, true).includes("leather")) {
                            // Add two more because it's preferred.
                            eligiblerestraints.push("armbinderleather")
                            eligiblerestraints.push("armbinderleather")
                        }
                    }
                    if (!getMitten(serverID, userID) && !getUserTags(serverID, userID).includes("latex")) {
                        eligiblerestraints.push("mittenslatex")
                        if (getUserTags(serverID, userID, true).includes("latex")) {
                            // Add two more because it's preferred.
                            eligiblerestraints.push("mittenslatex")
                            eligiblerestraints.push("mittenslatex")
                        }
                    }
                    if (!getMitten(serverID, userID)) {
                        eligiblerestraints.push("mittenstape")
                    }
                    if (!getMitten(serverID, userID)) {
                        eligiblerestraints.push("mittensmaid")
                    }
                    if (eligiblerestraints.length > 0) {
                        let choicerestraint = eligiblerestraints[Math.floor(Math.random() * eligiblerestraints.length)]
                        if (choicerestraint == "ball") {
                            assignGag(serverID, userID, "ball", 5, userID);
                            extratextt = `${extratextt}\nThe Mimic equips a **Ball Gag** on you!`
                        }
                        if (choicerestraint == "stuff") {
                            assignGag(serverID, userID, "stuff", 5, userID);
                            extratextt = `${extratextt}\nThe Mimic equips a **Stuff Gag** on you!`
                        }
                        if (choicerestraint == "glue") {
                            assignGag(serverID, userID, "glue", 5, userID);
                            extratextt = `${extratextt}\nThe Mimic equips a **Glue Gag** on you!`
                        }
                        if (choicerestraint == "tape") {
                            assignGag(serverID, userID, "tape", 5, userID);
                            extratextt = `${extratextt}\nThe Mimic equips a **Tape Gag** on you!`
                        }
                        if (choicerestraint == "chastitybelt") {
                            assignChastity(serverID, userID, userID, "belt_silver");
                            extratextt = `${extratextt}\nThe Mimic equips a **Silver Chastity Belt** on you!`
                        }
                        if (choicerestraint == "chastitybra") {
                            assignChastityBra(serverID, userID, userID, "bra_silver");
                            extratextt = `${extratextt}\nThe Mimic equips a **Silver Chastity Bra** on you!`
                        }
                        if (choicerestraint == "armbinderlatex") {
                            assignHeavy(serverID, userID, "armbinder_latex", userID);
                            extratextt = `${extratextt}\nThe Mimic equips a **Latex Armbinder** on you!`
                        }
                        if (choicerestraint == "armbinderleather") {
                            assignHeavy(serverID, userID, "armbinder_leather", userID);
                            extratextt = `${extratextt}\nThe Mimic equips a **Leather Armbinder** on you!`
                        }
                        if (choicerestraint == "mittenslatex") {
                            assignMitten(serverID, userID, "mittens_latex")
                            extratextt = `${extratextt}\nThe Mimic equips a pair of **Latex Mittens** on you!`
                        }
                        if (choicerestraint == "mittenstape") {
                            assignMitten(serverID, userID, "mittens_tape")
                            extratextt = `${extratextt}\nThe Mimic wraps your hands into **Taped Fists**!`
                        }
                        if (choicerestraint == "mittensmaid") {
                            assignMitten(serverID, userID, "mittens_maid")
                            extratextt = `${extratextt}\nThe Mimic equips a pair of **Good Maid Mittens** on you!`
                        }
                    }
                    delvedata.extratext = extratextt
                    modifyResolve(serverID, userID, -3);
                    return true
                },
                failurefunction: (serverID, userID, delvedata, resolve) => { return true }
            },
            {
                name: "Ignore it",
                shortoutcome_success: "You look at the chest and choose to ignore it. This isn't your first rodeo! The chest flashes as it seals again, showing a visage of teeth and tentacles inside.",
                longoutcome_success: "You look at the chest and it seems to stare back at you for the longest time before you turn away from it to ignore it. A soft hum can be heard as it magically locks itself from further tampering. As you stare back at it, a mess of teeth and tentacles show inside as it turns translucent! You managed to avoid a mimic!",
                shortoutcome_failure: "This cannot fail. (This is a bug, please report!)",
                longoutcome_failure: "Despite a 100% success rate, you somehow failed. (This is a bug, please report!)",
                statweight: {},
                statspecial: (serverID, userID, delvedata, resolve) => { return delvedata.stats },
                successfunction: (serverID, userID, delvedata, resolve) => { return true },
                failurefunction: (serverID, userID, delvedata, resolve) => { return true }
            }
        ],
        weight: 4,
        weightspecial: (serverID, userID, weight) => { return weight },
        weightforce: undefined,
        accentcolor: 0x0099ff
    },
    gardenintoxicatingspores: {
        name: "Spore Garden",
        hintdesc: "Hazy Vineyard",
        shortdesc: "You find a room full of foliage including plants with pink flowers. The room gives off a faint pink haze.",
        longdesc: "You encounter a room full of vines, flowers and plants snaking around stone pillars. The vines look innocuous enough but the flowers are pink and in full bloom as the room gives off a distinctly pink haze. A small whiff makes you feel slightly woozy as you find yourself suddenly considering how you feel about the various bondage restraints you usually encounter in this place.",
        extradesc: (serverID, userID, text, delvedata, resolve) => {
            if (getHeadwear(serverID, userID)?.find((f) => getBaseHeadwear(f.type)?.tags?.includes("gasmask"))) {
                text = `${text}\n\nYou are wearing a gasmask, so maintaining a clear head in this place should be trivial.`
            }
            return text;
        },
        revisitshortdesc: "You return to the room with the aphrodisiac spores.",
        revisitlongdesc: "You return to the room that houses the vines and aphrodisiac spores.",
        revisitextradesc: (serverID, userID, text, delvedata, resolve) => {
            if (getDelveFloorState(serverID, userID, delvedata.floor).burned) {
                // They burned the room, so there should be smouldering vines here. 
                text = `${text} The air has a heavy stench of burned perfume. Fortunately, the aphrodisiac in this state doesn't appear to affect you in the slightest as you look upon the smouldering ruin.`
            }
            else {
                text = `${text} The vines seem to have gone dormant, and the haze that once filled the air seems to have cleared up slightly. You can probably easily sneak around the vines right now.`
            }
            return text;
        },
        choices: [
            {
                name: "Proceed",
                shortoutcome_success: "You walk through the room with shallow breaths and make it to the other side with no issue.",
                longoutcome_success: "Taking a deep breath, you walk through the room. The haze clouds your vision a bit, but you manage to avoid touching any of the flowers and make it to the other side without any issues. A huge sigh of relief comes as you finally through the door with a clear head.",
                shortoutcome_failure: "You attempt to walk through the room but collapse momentarily, taking a deep whiff of the pink haze. You're left dazed, confused and horny as you make it to the other side.",
                longoutcome_failure: "You take a deep breath and attempt to walk through the room, but you lose your concentration as you trip over one of the vines. Your face falls forward and into one of the blooming floors, throwing forth a floating shower of spores that assault your senses. Your mind is racing in the thoughts of being tied up now as you barely manage to crawl the rest of the way to the other side. Perhaps you should keep crawling so you don't trip again...",
                statweight: {
                    dexterity: 10,
                },
                statspecial: (serverID, userID, delvedata, resolve) => {
                    if (getHeadwear(serverID, userID)?.find((f) => getBaseHeadwear(f.type)?.tags?.includes("gasmask"))) {
                        // If they are wearing a gasmask, they will always succeed.
                        delvedata.stats = {}; // This makes it 100%
                    }
                    else if (getHeavyRestrictions(serverID, userID)?.touchself && !getHeavyRestrictions(serverID, userID)?.touchothers) {
                        // If their legs are bound, they will auto fail this. 
                        delvedata.stats = {
                            dexterity: 99
                        }
                    }
                    return delvedata.stats
                },
                successfunction: (serverID, userID, delvedata, resolve) => { return true },
                failurefunction: (serverID, userID, delvedata, resolve) => {
                    addArousal(serverID, userID, 20)
                    resolve = Math.max(resolve - 5, 0)
                }
            },
            {
                name: "Burn it",
                shortoutcome_success: "You cast a fireball, exploding the room in purging fire and then walk to the other side.",
                longoutcome_success: "You wave your hands to cast a fireball. A moment later, the room explodes in bright orange fire as it consumes everything, from the vines and leaves all the way to the wretched pink flowers. The haze quickly fades away as the particles are seared into harmless nothingness. Satisfied the room is clear, you continue forth to the other side with a clear mind.",
                shortoutcome_failure: "You attempt to cast the fireball, but the plant grabs your wrist and fizzles your spell. You make it to the other side, but only after breathing in more of the fumes.",
                longoutcome_failure: "You wave your hands to cast the fireball spell, but the plant catches your wrist with a stray vine. Your spell fizzles away as it pulls you towards one of it's flowering blooms. It would be so easy to just let it tie you up... but no! You manage to pull away from the sentient vine and barely make your way to the other side of the room. The feeling of the vine holding you captive haunts your thoughts for a brief moment.",
                statweight: {
                    intelligence: 10,
                },
                statspecial: (serverID, userID, delvedata, resolve) => { return delvedata.stats },
                successfunction: (serverID, userID, delvedata, resolve) => {
                    getDelveFloorState(serverID, userID, delvedata.floor).burned = true;
                },
                failurefunction: (serverID, userID, delvedata, resolve) => {
                    addArousal(serverID, userID, 20)
                    resolve = Math.max(resolve - 5, 0)
                }
            }
        ],
        weight: 5,
        weightspecial: (serverID, userID, weight) => { return weight },
        weightforce: undefined,
        accentcolor: 0x0099ff
    },
    hangingchainsroom: {
        name: "Hall of Draping Chains",
        hintdesc: "Hallway with Chains",
        shortdesc: "You find a hallway with an infinite number of chains draping from the ceiling.",
        longdesc: "You walk into a dark hallway, stepping bravely into the inky black void. As the door shuts behind you, it illuminates to reveal a countless number of chains hanging from the ceiling, of varying sizes and colors. Some have padlocks and cuffs on them. In the corner of your eye, you swear you just saw a chain fidget slightly. Whatever you decide to do, it appears these chains are not simply what they appear to be on the surface.",
        extradesc: (serverID, userID, text, delvedata, resolve) => {
            return text;
        },
        revisitshortdesc: "You return to the room with the moving chains.",
        revisitlongdesc: "You return to the dark hallway that houses the mysterious moving chains. They still linger there, taunting you to touch them.",
        revisitextradesc: (serverID, userID, text, delvedata, resolve) => {
            if (getDelveFloorState(serverID, userID, delvedata.floor).dodged) {
                // They successfully dodged the chains! 
                text = `${text} Fortunately, your nimble dodging earlier appears to have convinced them they would probably be unable to bind you anyway.`
            }
            else {
                text = `${text} Your breath shakes slightly as you recall the sensations of the chains wrapping around your body, and the unforgiving clack of the cuffs as they wrapped aroung your wrists...`
            }
            return text;
        },
        choices: [
            {
                name: "Dodge the Chains",
                shortoutcome_success: "Using careful movements, you manage to slip past all of the wiggly chains!",
                longoutcome_success: "You weave between all of the wiggly chains, carefully stepping to and from to avoid all of the obviously moving ones. You come close to disturbing a couple of them, but fortunately your limber movements can just barely make it to the end!",
                shortoutcome_failure: "You try to walk through the .",
                // region current work
                longoutcome_failure: "You take a deep breath and attempt to walk through the room, but you lose your concentration as you trip over one of the vines. Your face falls forward and into one of the blooming floors, throwing forth a floating shower of spores that assault your senses. Your mind is racing in the thoughts of being tied up now as you barely manage to crawl the rest of the way to the other side. Perhaps you should keep crawling so you don't trip again...",
                statweight: {
                    dexterity: 10,
                },
                statspecial: (serverID, userID, delvedata, resolve) => {
                    if (!getHeavyRestrictions(serverID, userID)?.touchothers) {
                        // If their legs are bound, they will auto fail this. 
                        delvedata.stats = {
                            dexterity: 99
                        }
                    }
                    return delvedata.stats
                },
                successfunction: (serverID, userID, delvedata, resolve) => { return true },
                failurefunction: (serverID, userID, delvedata, resolve) => {
                    addArousal(serverID, userID, 20)
                    resolve = Math.max(resolve - 5, 0)
                }
            },
            {
                name: "Burn it",
                shortoutcome_success: "You cast a fireball, exploding the room in purging fire and then walk to the other side.",
                longoutcome_success: "You wave your hands to cast a fireball. A moment later, the room explodes in bright orange fire as it consumes everything, from the vines and leaves all the way to the wretched pink flowers. The haze quickly fades away as the particles are seared into harmless nothingness. Satisfied the room is clear, you continue forth to the other side with a clear mind.",
                shortoutcome_failure: "You attempt to cast the fireball, but the plant grabs your wrist and fizzles your spell. You make it to the other side, but only after breathing in more of the fumes.",
                longoutcome_failure: "You wave your hands to cast the fireball spell, but the plant catches your wrist with a stray vine. Your spell fizzles away as it pulls you towards one of it's flowering blooms. It would be so easy to just let it tie you up... but no! You manage to pull away from the sentient vine and barely make your way to the other side of the room. The feeling of the vine holding you captive haunts your thoughts for a brief moment.",
                statweight: {
                    intelligence: 10,
                },
                statspecial: (serverID, userID, delvedata, resolve) => { return delvedata.stats },
                successfunction: (serverID, userID, delvedata, resolve) => {
                    getDelveFloorState(serverID, userID, delvedata.floor).burned = true;
                },
                failurefunction: (serverID, userID, delvedata, resolve) => {
                    addArousal(serverID, userID, 20)
                    resolve = Math.max(resolve - 5, 0)
                }
            }
        ],
        weight: 5,
        weightspecial: (serverID, userID, weight) => { return weight },
        weightforce: undefined,
        accentcolor: 0x0099ff
    }
}

/*******
 * Generates the output modal and returns it. This should be an output for a message.send function. 
 * 
 * - (user ID) user - The user ID doing the delve
 * - (integer) floor - The floor number the user is visiting.
 *******/
async function generateDelveModal(serverID, user, floor, incomingdelvedata) {
    traceFirstParam(arguments[0]);
    let floordata = delveroomchoices[process.delveuserdata[serverID][user]?.floorarr[floor]] ?? delveroomchoices["errorroom"]
    let delveuserdata = process.delveuserdata[serverID][user]

    let floortext = floordata[`${ getCurrentFloor(serverID, user) > delveuserdata.floorscompleted ? "" : "revisit" }longdesc`]
    floortext = floordata[`${ getCurrentFloor(serverID, user) > delveuserdata.floorscompleted ? "" : "revisit" }extradesc`](serverID, user, floortext, { floor: floor })
    floortext = `## ${floordata.name}\n\n${floortext}`

    if (incomingdelvedata && incomingdelvedata.completedtext) { floortext = `## ${floordata.name}\n\n${incomingdelvedata.completedtext}` }

    // Set room choice buttons!
    // Alternatively, select 3 random floors by vaguedescription to display if the current floor is completed, but floors length is not longer.
    let roomchoices = [];
    let directiontext = [];
    if (getCurrentFloor(serverID, user) > delveuserdata.floorscompleted) {
        // This floor has not been cleared
        for (let i = 0; i < floordata.choices.length; i++) {
            // Calculate the success chance for this action. 
            // 
            // Initial player stats will be modified by the statspecial. If no stats are specified, the action is assumed 100% success chance. 
            // Success is given by 0.5 + (playerskill - skillcheck) * 0.2. Skill checks will be multiplied to get the final result, clamped 0.0-1.0.
            // For example, if a choice requires 12 intelligence and the player has 11 intelligence, the success chance will be 30%.
            // If the choice also requires 10 dexterity and they have 12 dexterity, then the skill chance will be 0.3 * 0.9, or 27%. 
            let playerstats = getDelvePlayerStats(serverID, user);
            let floorstats = floordata.choices[i].statweight;
            let delvedata = {
                stats: floorstats,
                playerstats: playerstats,
                delveuserdata: delveuserdata
            }
            floorstats = floordata.choices[i].statspecial(serverID, user, delvedata); // Modify the stats!

            

            let successchance = 1.0;
            Object.keys(floorstats).forEach((stat) => {
                let successmult = Math.min(Math.max(0.5 + ((playerstats[stat] - floorstats[stat]) * 0.2), 0.0), 1.0)
                successchance = successchance * successmult;
            })
            let buttoncolor = ButtonStyle.Success
            if (successchance < 0.8) {
                buttoncolor = ButtonStyle.Primary
            }
            if (successchance < 0.5) {
                buttoncolor = ButtonStyle.Secondary
            }
            if (successchance < 0.2) {
                buttoncolor = ButtonStyle.Danger
            }

            roomchoices.push(new ButtonBuilder()
                .setCustomId(`delve_${serverID}_${user}_${floor}_button${i}`)
                .setLabel(`${floordata.choices[i].name} (${successchance * 100}% chance)`)
                .setStyle(buttoncolor)
            )
        }
    }
    // Else, if theyve completed the primary action, generate a list of buttons as options where to go
    else if ((delveuserdata.floorarr.length - 1) == getCurrentFloor(serverID, user)) {
        roomchoices = chooseNextRooms(user, 3);
        roomchoices = roomchoices.map((r) => {
            return new ButtonBuilder()
                        .setCustomId(`delve_${serverID}_${user}_${floor}_newroom_${r}`)
                        .setLabel(delveroomchoices[r].hintdesc)
                        .setStyle(ButtonStyle.Success)
        })
    }

    // Set the back and forward buttons
    // Backward button if floor > 0, disable if floor <= 0;
    // Level display counter
    // Forward button if floor < floors completed
    let moveroomchoices = [
        // Previous Floor
        new ButtonBuilder()
            .setCustomId(`delve_${serverID}_${user}_${floor}_backbutton`)
            .setLabel("Previous Floor")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled((floor <= 0)), // Disable if we're at the entrance!
        // Floor Counter
        new ButtonBuilder()
            .setCustomId(`delve_${serverID}_${user}_${floor}_floorcounter`)
            .setLabel(`Floor ${floor}`)
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(true),
        // Next Floor
        new ButtonBuilder()
            .setCustomId(`delve_${serverID}_${user}_${floor}_nextbutton`)
            .setLabel(`Next Floor`)
            .setStyle(ButtonStyle.Secondary)
            .setDisabled((floor >= process.delveuserdata[serverID][user].floorscompleted) && ((process.delveuserdata[serverID][user].floorarr.length - 1) <= parseInt(process.delveuserdata[serverID][user].floor))) // Disable if current floor is NOT completed
    ];

    let outcontainer = new ContainerBuilder()
        .setAccentColor(floordata.accentcolor)
        .addTextDisplayComponents((td) => 
            td.setContent(
                floortext
            ),
        )
        .addSeparatorComponents((sep) => sep);

    if (incomingdelvedata && incomingdelvedata.extratext) {
        outcontainer.addTextDisplayComponents((td) => 
            td.setContent(incomingdelvedata.extratext),
        )
        outcontainer.addSeparatorComponents((sep) => sep);
    }

    if (roomchoices.length > 0) {
        let optiontext = (getCurrentFloor(serverID, user) > delveuserdata.floorscompleted) ? `You decide to...` : `In the next room you see a...`
        outcontainer.addTextDisplayComponents((td) => 
            td.setContent(optiontext),
        )
        outcontainer.addActionRowComponents((ar) => 
            ar.addComponents(...roomchoices)
        )
        outcontainer.addSeparatorComponents((sep) => sep);
    }

    if (delveModalStats(serverID, user).length > 0) {
        outcontainer.addTextDisplayComponents((td) => 
            td.setContent(delveModalStats(serverID, user))
        )
    }

    outcontainer.addActionRowComponents((ar) => 
        ar.addComponents(...moveroomchoices)
    )

    return { components: [outcontainer], flags: [MessageFlags.IsComponentsV2] }
}

/********
 * Generates a weighted list (with modifications to weights) and then selects rooms from that list
 * 
 * - (user id) user - User ID doing the Delve
 * - (integer) roomnumber - Number of rooms to select
 ********/
function chooseNextRooms(serverID, user, roomnumber) {
    traceFirstParam(arguments[0]);
    let rooms = {};
    let forcerooms = {};
    let outrooms = [];
    Object.keys(delveroomchoices).forEach((r) => {
        let weight = delveroomchoices[r].weightspecial(serverID, user, delveroomchoices[r].weight)
        let weightforce = delveroomchoices[r].weightforce ? delveroomchoices[r].weightforce() : false;
        if (weightforce) {
            forcerooms[r] = {
                weight: Math.min(weight, 1),
                id: r
            }
        }
        if (weight > 0) {
            // If the weight is 0 or below, it should never roll. 
            rooms[r] = {
                weight: weight,
                id: r
            }
        }
    })
    let roomrolls = rooms;
    if (Object.keys(forcerooms).length > 0) {
        roomrolls = forcerooms
    }
    for (let i = 0; ((i < roomnumber) && (Object.keys(roomrolls).length > 0)); i++) {
        // Shuffle the set of rooms each time we grab a new one. 
        let roomarr = arrayShuffle(Object.keys(roomrolls).map((r) => roomrolls[r]));

        // Now determine the max number we can go to by weight
        let weightmax = roomarr.reduce((prev, curr) => { return (prev += curr.weight) }, 0)

        // Roll a random number between 0 and the weight max.
        let weightroll = Math.random() * weightmax;

        // Now subtract each weight until we have a negative number. 
        let roomiterator = -1;
        while((roomiterator < roomarr.length) && (weightroll > 0)) {
            roomiterator++;
            weightroll = weightroll - roomarr[roomiterator].weight;
        }
        // When this loop *finishes*, we should have the room index on roomarr which this weight matches.
        // Since it is randomly shuffled, this should be sufficiently random. 
        outrooms.push(roomarr[roomiterator].id)

        // Now cull this from the list. If we have less than 3 eligible rooms, provide less than 3 rooms
        delete roomrolls[roomarr[roomiterator].id];
    }

    console.log(outrooms);
    return outrooms;
}

/*******
 * Generates the Delve Stats display for the delve modal
 * 
 * - (user id) user - User ID doing the Delve
 *******/
function delveModalStats(serverID, user) {
    traceFirstParam(arguments[0]);
    let outtext = `**Player:** <@${user}>`;
    if (getResolve(user)) {
        outtext = `${outtext}\n**Resolve:** ${getResolve(serverID, user)}`
    }
    if (process.delveuserdata[serverID][user] && (process.delveuserdata[serverID][user].floorscompleted != undefined)) {
        outtext = `${outtext}\n**Floors Completed:** ${Math.max(process.delveuserdata[serverID][user].floorscompleted, 0)}`
    }
    return outtext;
}

/*******
 * Handle Delve slash command interactions
 * 
 * (interaction) interaction - the interaction received
 *******/
async function handleDelveSlashCommand(interaction) {
    let subc = interaction.options.getSubcommand();
    if (subc == "run") {
        let currfloor = getCurrentFloor(interaction.guildId, interaction.user.id);
        if (currfloor === undefined) {
            // They are NOT on a delve right now. We should have one generated. 
            setNextDelveRoom(interaction.guildId, interaction.user.id);
        }
        console.log(getCurrentFloor(interaction.guildId, interaction.user.id))
        interaction.reply(await generateDelveModal(interaction.guildId, interaction.user.id, getCurrentFloor(interaction.guildId, interaction.user.id)))
    }
    else if (subc == "inventory") {
        interaction.reply(`The Inventory command has not been implemented yet.`)
    }
    else if (subc == "stats") {
        interaction.reply(await generateDelveStatModal(interaction))
    }
    else {
        console.log("No suitable subcommand found - " + subc);
        interaction.reply(`There was an error with the subcommand run. Please let Enraa know.`)
    }
}

/******
 * Handle the button events from Delve
 * 
 * - (interaction) - The Interaction object from /delve
 ******/
async function handleDelveInteraction(interaction) {
    await interaction.deferUpdate();
    markForSave("delveuserdata");
    let buttonparts = interaction.customId.split("_")

    // If this isn't the user that is doing the delve, stop here. 
    if (buttonparts[1] != interaction.user.id) {
        return;
    }

    let buttonfloor = buttonparts[2]
    // Navigation buttons
    if (buttonparts[3] && (buttonparts[3] == "backbutton")) {
        process.delveuserdata[interaction.guildId][interaction.user.id].floor = parseInt(buttonfloor) - 1
        interaction.editReply(await generateDelveModal(interaction.guildId, interaction.user.id, parseInt(buttonfloor) - 1))
        return;
    } 
    if (buttonparts[3] && (buttonparts[3] == "nextbutton")) {
        process.delveuserdata[interaction.guildId][interaction.user.id].floor = parseInt(buttonfloor) + 1
        interaction.editReply(await generateDelveModal(interaction.guildId, interaction.user.id, parseInt(buttonfloor) + 1))
        return
    } 
    // Room choice buttons
    if (buttonparts[3] && (buttonparts[3].startsWith("button"))) {
        let choicenum = buttonparts[3].slice(-1); // Get num at end of 3rd part
        let delvedata = {};
        if (process.delveuserdata && process.delveuserdata[interaction.guildId][interaction.user.id] && process.delveuserdata[interaction.guildId][interaction.user.id].floorarr && process.delveuserdata[interaction.guildId][interaction.user.id].floorarr[buttonfloor]) {
            let floordata = delveroomchoices[process.delveuserdata[interaction.guildId][interaction.user.id].floorarr[buttonfloor]]
            let playerstats = getDelvePlayerStats(interaction.guildId, interaction.user.id);
            let floorstats = floordata.choices[choicenum].statweight;
            delvedata = {
                stats: floorstats,
                playerstats: playerstats,
                floor: parseInt(buttonfloor),
                //delveuserdata: delveuserdata
            }
            floorstats = floordata.choices[choicenum].statspecial(interaction.guildId, interaction.user.id, delvedata); // Modify the stats!

            let successchance = 1.0;
            Object.keys(floorstats).forEach((stat) => {
                let successmult = Math.min(Math.max(0.5 + ((playerstats[stat] - floorstats[stat]) * 0.2), 0.0), 1.0)
                successchance = successchance * successmult;
            })

            if (!(successchance > 0.98)) { // less than 2% chance to fail, we'll just give it to them lol
                let randomroll = Math.random();
                if (randomroll < successchance) {
                    // Successful!
                    if (floordata.choices[choicenum].successfunction) { floordata.choices[choicenum].successfunction(interaction.guildId, interaction.user.id, delvedata) }
                    if (floordata.choices[choicenum].longoutcome_success) { delvedata.completedtext = floordata.choices[choicenum].longoutcome_success }
                }
                else {
                    // Failed
                    if (floordata.choices[choicenum].failurefunction) { floordata.choices[choicenum].failurefunction(interaction.guildId, interaction.user.id, delvedata) }
                    if (floordata.choices[choicenum].longoutcome_success) { delvedata.completedtext = floordata.choices[choicenum].longoutcome_failure }
                }
            }
            else {
                // Successful!
                if (floordata.choices[choicenum].successfunction) { floordata.choices[choicenum].successfunction(interaction.guildId, interaction.user.id, delvedata) }
                if (floordata.choices[choicenum].longoutcome_success) { delvedata.completedtext = floordata.choices[choicenum].longoutcome_success }
            }
        }
        // Now increment the floor completed counter. 
        process.delveuserdata[interaction.guildId][interaction.user.id].floorscompleted = parseInt(process.delveuserdata[interaction.guildId][interaction.user.id].floorscompleted) + 1;
        console.log(delvedata);
        interaction.editReply(await generateDelveModal(interaction.guildId, interaction.user.id, buttonfloor, delvedata))
        return
    } 
    if (buttonparts[3] && (buttonparts[3].startsWith("newroom"))) {
        if (process.delveuserdata && process.delveuserdata[interaction.guildId] && process.delveuserdata[interaction.guildId][interaction.user.id] && process.delveuserdata[interaction.guildId][interaction.user.id].floorarr) {
            process.delveuserdata[interaction.guildId][interaction.user.id].floorarr.push(buttonparts[4])
            process.delveuserdata[interaction.guildId][interaction.user.id].floor = parseInt(buttonfloor) + 1
            interaction.editReply(await generateDelveModal(interaction.guildId, interaction.user.id, parseInt(buttonfloor) + 1))
        }
    }
}

/********
 * Generates a Delve Stat selection Modal
 * 
 * - (interaction object) interaction - The interaction to respond to
 ********/
async function generateDelveStatModal(interaction, menu) {
    let pagecomponents = [];
    let currstats = getDelvePlayerStats(interaction.guildId, interaction.user.id);
    let unallocatedtext = (currstats.unallocated > 0) ? `\n**Unallocated Points:** ${currstats.unallocated}` : ""
    let maintextdisplay = `## Delve Stats\n**Player:** <@${interaction.user.id}>\n**Level:** ${currstats.level}${unallocatedtext}\n`
    let maintd = new TextDisplayBuilder().setContent(maintextdisplay)
    pagecomponents.push(maintd);

    let statsections = {
        Main: [
            { name: "Strength", statname: "strength", desc: "Main stat that dictates your ability to perform actions involving strength, such as moving boulders and opening doors with force. More points will increase the likelihood of success." },
            { name: "Dexterity", statname: "dexterity", desc: "Main stat that dictates your ability to perform actions involving agility and precision, such as dodging projectiles or contorting through tight spaces. More points will increase the likelihood of success." },
            { name: "Intelligence", statname: "intelligence", desc: "Main stat that dictates your ability to perform actions involving spellcasting and puzzle-solving, such as powering up ancient doors or burning plants. More points will increase the likelihood of success." },
            { name: "Stamina", statname: "stamina", desc: "Main stat that dictates your ability to endure the trials of the dungeon. More points will increase your starting Resolve and influence some events." },
        ],
        Kink: [
            { name: "Dominance", statname: "dominance", desc: "Kink stat dictating your ability to assert control. More points may allow you to convince some denizens to obey you instead in events involving accepting bondage." },
            { name: "Submissive", statname: "submissive", desc: "Kink stat dictating your ability to submit to commands. More points may reduce the resolve loss (or even cause you to *gain* it in some cases!) with events involving accepting bondage from denizens." },
            { name: "Rigger", statname: "rigger", desc: "Kink stat dictating your ability to tie others up. More points may allow you to counter denizens with bondage or allow you to solve certain puzzles involving tying them up." },
            { name: "Rope Bunny", statname: "ropebunny", desc: "Kink stat dictating your ability to be tied up. More points may reduce resolve loss when tied up from traps or other automated forms of bondage." },
        ],
        Affinity: [
            { name: "Latex", statname: "latex", desc: "Affinity stat dictating your affinity and love for Latex. More points may reduce resolve loss when affected by Latex or slime related bondage, or allow you to solve some puzzles with Latex instead." },
            { name: "Leather", statname: "leather", desc: "Affinity stat dictating your affinity and love for Leather. More points may reduce resolve loss when affected by Leather bondage, or allow you to solve some puzzles with Leather instead." },
            { name: "Metal", statname: "metal", desc: "Affinity stat dictating your affinity and love for Metal. More points may reduce resolve loss when affected by Metal or cybernetic bondage, or allow you to solve some puzzles with Metal instead." },
            { name: "Magic", statname: "magic", desc: "Affinity stat dictating your affinity and love for Magic. More points may reduce resolve loss when affected by magical bondage, or allow you to solve some puzzles with Magic instead." },
        ]
    }

    if (menu == "Overview") {
        let overviewstats = ``
        Object.keys(statsections).forEach((k) => {
            overviewstats = `${overviewstats}\n## ${k}`
            statsections[k].forEach((stat) => {
                overviewstats = `${overviewstats}\n-# **${stat.name}**: ${currstats[stat.statname]}`
            })
        })
        let overviewtd = new TextDisplayBuilder().setContent(overviewstats);
        pagecomponents.push(overviewtd);
    }
    else {
        if (menu == undefined) { menu = "Main" }

        statsections[menu].forEach((stats) => {
            pagecomponents.push(new TextDisplayBuilder().setContent(`**${stats.name}** - ${stats.desc}`));
            let buttons = [
                // -5
                new ButtonBuilder()
                    .setCustomId(`delve_decrease_${stats.statname}_5`)
                    .setLabel("-5")
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(parseInt(currstats[stats.statname]) <= 5),
                // -1
                new ButtonBuilder()
                    .setCustomId(`delve_decrease_${stats.statname}_1`)
                    .setLabel("-1")
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(parseInt(currstats[stats.statname]) <= 1),
                // Current Level
                new ButtonBuilder()
                    .setCustomId(`delve_currstatname_${stats.statname}`)
                    .setLabel(`${stats.name}: ${currstats[stats.statname]}`)
                    .setStyle(ButtonStyle.Primary)
                    .setDisabled(true),
                // +1
                new ButtonBuilder()
                    .setCustomId(`delve_increase_${stats.statname}_1`)
                    .setLabel("+1")
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(parseInt(currstats[stats.statname]) >= 20),
                // +5
                new ButtonBuilder()
                    .setCustomId(`delve_increase_${stats.statname}_5`)
                    .setLabel("+1")
                    .setStyle(ButtonStyle.Secondary)
                    .setDisabled(parseInt(currstats[stats.statname]) >= 16)
            ]
            pagecomponents.push(new ActionRowBuilder().addComponents(...buttons))
        })
    }

    // Menu Selector
    let menupageoptions = new StringSelectMenuBuilder().setCustomId("delvestats_menuselector");
    menupageoptions.addOptions(new StringSelectMenuOptionBuilder().setLabel("Overview").setValue(`delve_select_Overview`))
    Object.keys(statsections).forEach((k) => {
        menupageoptions.addOptions(new StringSelectMenuOptionBuilder().setLabel(k).setValue(`delvestats_select_${k}`))
    })
    menupageoptions.setPlaceholder(menu ?? "Main");
    pagecomponents.push(new ActionRowBuilder().addComponents(menupageoptions));

    return { components: pagecomponents, flags: [MessageFlags.IsComponentsV2, MessageFlags.Ephemeral] }
}

exports.handleDelveSlashCommand = handleDelveSlashCommand;
exports.handleDelveInteraction = handleDelveInteraction;
