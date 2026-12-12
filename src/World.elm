module World exposing (Animal, AnimalItem, Chart, Coffee, Column, Due, EditorQuestion, HistoryItem, Insights, InviteItem, Invites, Kept, Letters, MedDay, MedEntry, Meds, OpenedLetter, SavedMed, SealedLetter, SetOption, Shared, Snapshot, Visit, Waiting, Wasser, World, Ziggy, decode, decodeShared)

import CheckIn exposing (Flags, Question)
import Json.Decode as Decode exposing (Decoder)


type alias World =
    { tomorrowDate : String
    , tomorrowSummary : String
    , fewDays : String
    , nextWeek : String
    , inAMonth : String
    , canShare : Bool
    , snapshot : Maybe Snapshot
    , setId : String
    , sets : List SetOption
    , animal : Animal
    , history : List HistoryItem
    , coffee : Coffee
    , wasser : Wasser
    , ziggy : Maybe Ziggy
    , medication : Meds
    , insights : Insights
    , due : List Due
    , presets : List String
    , defaultMessage : String
    , editorNote : String
    , questions : { morning : List EditorQuestion, evening : List EditorQuestion }
    , invitations : Invites
    , letters : Letters
    , shared : Maybe Shared
    , visit : Visit
    , visitToday : String
    , visitNote : String
    , morning : Flags
    , evening : Flags
    , install : Bool
    }


type alias Snapshot =
    { kind : String, mood : String, energy : String }


type alias SetOption =
    { id : String, label : String, emoji : String }


type alias AnimalItem =
    { emoji : String
    , name : String
    , message : String
    , description : String
    , energy : String
    , mood : String
    , cognitive : String
    , social : String
    , anxiety : String
    }


type alias Animal =
    { placeholder : String
    , previewLabel : String
    , cardTitle : String
    , items : List AnimalItem
    , saved : Maybe AnimalItem
    , noted : String
    }


type alias HistoryItem =
    { dateLabel : String
    , emoji : String
    , name : String
    , energy : Float
    , mood : Float
    , cognitive : Float
    , social : Float
    , anxiety : Float
    }


type alias Coffee =
    { cups : Int, note : String, warning : String, events : List String }


type alias Wasser =
    { glasses : Int, note : String }


type alias Ziggy =
    { level : Int, message : String }


type alias SavedMed =
    { id : String, name : String, dose : String }


type alias MedEntry =
    { id : String, name : String, dose : String, note : String, time : String, takenAt : String }


type alias MedDay =
    { date : String, heading : String, entries : List MedEntry }


type alias Meds =
    { today : String, saved : List SavedMed, days : List MedDay }


type alias Insights =
    { status : String, message : String, items : List { id : String, text : String } }


type alias Due =
    { id : String, message : String }


type alias EditorQuestion =
    { id : String
    , section : String
    , label : String
    , kind : String
    , min : Maybe Float
    , max : Maybe Float
    , step : Maybe Float
    , placeholder : String
    , builtin : Bool
    , hidden : Bool
    }


type alias InviteItem =
    { id : String
    , time : String
    , days : List Int
    , message : String
    , enabled : Bool
    , notify : Bool
    }


type alias Invites =
    { enabled : Bool, items : List InviteItem }


type alias SealedLetter =
    { id : String, ready : Bool, eyebrow : String, heading : String, hasSnapshot : Bool }


type alias Column =
    { meta : String, name : String, mood : String, energy : String, note : String }


type alias OpenedLetter =
    { id : String
    , openedLabel : String
    , preview : String
    , writtenLabel : String
    , body : String
    , showCompare : Bool
    , then_ : Maybe Column
    , today : Maybe Column
    }


type alias Waiting =
    { many : Bool, firstId : String }


type alias Kept =
    { key : String, label : String, to : String, opensAt : String, tlock : String }


type alias Letters =
    { sealed : List SealedLetter
    , opened : List OpenedLetter
    , waiting : Maybe Waiting
    , kept : List Kept
    }


type alias Shared =
    { to : String, opensAt : String, tlock : String, day : String, waiting : Bool, kept : Bool }


type alias Chart =
    { label : String
    , line : String
    , ticks : List { y : Float, text : String, strong : Bool }
    , circles : List { x : Float, y : Float, morning : Bool }
    , xlabels : List { x : Float, text : String }
    , caption : String
    }


type alias Visit =
    { rangeLabel : String
    , dayCount : Int
    , noMood : Bool
    , chart : Maybe Chart
    , groups : List { section : String, lines : List String }
    , showNotable : Bool
    , notableEmpty : Bool
    , lighter : List { title : String, note : String }
    , heavier : List { title : String, note : String }
    , recurring : List String
    }


decode : Decode.Value -> Result Decode.Error World
decode =
    Decode.decodeValue world


decodeShared : Decoder Shared
decodeShared =
    shared


world : Decoder World
world =
    Decode.succeed World
        |> andMap (Decode.field "tomorrowDate" Decode.string)
        |> andMap (Decode.field "tomorrowSummary" Decode.string)
        |> andMap (Decode.field "fewDays" Decode.string)
        |> andMap (Decode.field "nextWeek" Decode.string)
        |> andMap (Decode.field "inAMonth" Decode.string)
        |> andMap (Decode.field "canShare" Decode.bool)
        |> andMap (Decode.field "snapshot" (Decode.nullable snapshot))
        |> andMap (Decode.field "setId" Decode.string)
        |> andMap (Decode.field "sets" (Decode.list setOption))
        |> andMap (Decode.field "animal" animal)
        |> andMap (Decode.field "history" (Decode.list historyItem))
        |> andMap (Decode.field "coffee" coffee)
        |> andMap (Decode.field "wasser" wasser)
        |> andMap (Decode.field "ziggy" (Decode.nullable ziggy))
        |> andMap (Decode.field "medication" meds)
        |> andMap (Decode.field "insights" insights)
        |> andMap (Decode.field "due" (Decode.list due))
        |> andMap (Decode.field "presets" (Decode.list Decode.string))
        |> andMap (Decode.field "defaultMessage" Decode.string)
        |> andMap (Decode.field "editorNote" Decode.string)
        |> andMap (Decode.field "questions" questions)
        |> andMap (Decode.field "invitations" invites)
        |> andMap (Decode.field "letters" letters)
        |> andMap (Decode.field "shared" (Decode.nullable shared))
        |> andMap (Decode.field "visit" visit)
        |> andMap (Decode.field "visitToday" Decode.string)
        |> andMap (Decode.field "visitNote" Decode.string)
        |> andMap (Decode.field "morning" flags)
        |> andMap (Decode.field "evening" flags)
        |> andMap (Decode.field "install" Decode.bool)


snapshot : Decoder Snapshot
snapshot =
    Decode.map3 Snapshot
        (Decode.field "kind" Decode.string)
        (Decode.field "mood" Decode.string)
        (Decode.field "energy" Decode.string)


setOption : Decoder SetOption
setOption =
    Decode.map3 SetOption
        (Decode.field "id" Decode.string)
        (Decode.field "label" Decode.string)
        (Decode.field "emoji" Decode.string)


animal : Decoder Animal
animal =
    Decode.map6 Animal
        (Decode.field "placeholder" Decode.string)
        (Decode.field "previewLabel" Decode.string)
        (Decode.field "cardTitle" Decode.string)
        (Decode.field "items" (Decode.list animalItem))
        (Decode.field "saved" (Decode.nullable animalItem))
        (Decode.oneOf [ Decode.field "saved" (Decode.field "noted" Decode.string), Decode.succeed "" ])


animalItem : Decoder AnimalItem
animalItem =
    Decode.succeed AnimalItem
        |> andMap (Decode.field "emoji" Decode.string)
        |> andMap (Decode.field "name" Decode.string)
        |> andMap (Decode.field "message" Decode.string)
        |> andMap (Decode.field "description" Decode.string)
        |> andMap (Decode.field "energy" Decode.string)
        |> andMap (Decode.field "mood" Decode.string)
        |> andMap (Decode.field "cognitive" Decode.string)
        |> andMap (Decode.field "social" Decode.string)
        |> andMap (Decode.field "anxiety" Decode.string)


historyItem : Decoder HistoryItem
historyItem =
    Decode.succeed HistoryItem
        |> andMap (Decode.field "dateLabel" Decode.string)
        |> andMap (Decode.field "emoji" Decode.string)
        |> andMap (Decode.field "name" Decode.string)
        |> andMap (Decode.field "energy" Decode.float)
        |> andMap (Decode.field "mood" Decode.float)
        |> andMap (Decode.field "cognitive" Decode.float)
        |> andMap (Decode.field "social" Decode.float)
        |> andMap (Decode.field "anxiety" Decode.float)


coffee : Decoder Coffee
coffee =
    Decode.map4 Coffee
        (Decode.field "cups" Decode.int)
        (Decode.field "note" Decode.string)
        (Decode.field "warning" Decode.string)
        (Decode.field "events" (Decode.list Decode.string))


wasser : Decoder Wasser
wasser =
    Decode.map2 Wasser
        (Decode.field "glasses" Decode.int)
        (Decode.field "note" Decode.string)


ziggy : Decoder Ziggy
ziggy =
    Decode.map2 Ziggy
        (Decode.field "level" Decode.int)
        (Decode.field "message" Decode.string)


meds : Decoder Meds
meds =
    Decode.map3 Meds
        (Decode.field "today" Decode.string)
        (Decode.field "saved" (Decode.list savedMed))
        (Decode.field "days" (Decode.list medDay))


savedMed : Decoder SavedMed
savedMed =
    Decode.map3 SavedMed
        (Decode.field "id" Decode.string)
        (Decode.field "name" Decode.string)
        (Decode.field "dose" Decode.string)


medDay : Decoder MedDay
medDay =
    Decode.map3 MedDay
        (Decode.field "date" Decode.string)
        (Decode.field "heading" Decode.string)
        (Decode.field "entries" (Decode.list medEntry))


medEntry : Decoder MedEntry
medEntry =
    Decode.map6 MedEntry
        (Decode.field "id" Decode.string)
        (Decode.field "name" Decode.string)
        (Decode.field "dose" Decode.string)
        (Decode.field "note" Decode.string)
        (Decode.field "time" Decode.string)
        (Decode.field "takenAt" Decode.string)


insights : Decoder Insights
insights =
    Decode.map3 Insights
        (Decode.field "status" Decode.string)
        (Decode.field "message" Decode.string)
        (Decode.field "items" (Decode.list (Decode.map2 (\id text -> { id = id, text = text }) (Decode.field "id" Decode.string) (Decode.field "text" Decode.string))))


due : Decoder Due
due =
    Decode.map2 Due
        (Decode.field "id" Decode.string)
        (Decode.field "message" Decode.string)


questions : Decoder { morning : List EditorQuestion, evening : List EditorQuestion }
questions =
    Decode.map2 (\morning evening -> { morning = morning, evening = evening })
        (Decode.field "morning" (Decode.list editorQuestion))
        (Decode.field "evening" (Decode.list editorQuestion))


editorQuestion : Decoder EditorQuestion
editorQuestion =
    Decode.succeed EditorQuestion
        |> andMap (Decode.field "id" Decode.string)
        |> andMap (Decode.field "section" Decode.string)
        |> andMap (Decode.field "label" Decode.string)
        |> andMap (Decode.field "type" Decode.string)
        |> andMap (Decode.field "min" (Decode.nullable Decode.float))
        |> andMap (Decode.field "max" (Decode.nullable Decode.float))
        |> andMap (Decode.field "step" (Decode.nullable Decode.float))
        |> andMap (Decode.field "placeholder" Decode.string)
        |> andMap (Decode.field "builtin" Decode.bool)
        |> andMap (Decode.field "hidden" Decode.bool)


invites : Decoder Invites
invites =
    Decode.map2 Invites
        (Decode.field "enabled" Decode.bool)
        (Decode.field "items" (Decode.list inviteItem))


inviteItem : Decoder InviteItem
inviteItem =
    Decode.map6 InviteItem
        (Decode.field "id" Decode.string)
        (Decode.field "time" Decode.string)
        (Decode.field "days" (Decode.list Decode.int))
        (Decode.field "message" Decode.string)
        (Decode.field "enabled" Decode.bool)
        (Decode.field "notify" Decode.bool)


letters : Decoder Letters
letters =
    Decode.map4 Letters
        (Decode.field "sealed" (Decode.list sealedLetter))
        (Decode.field "opened" (Decode.list openedLetter))
        (Decode.field "waiting" (Decode.nullable waiting))
        (Decode.field "kept" (Decode.list kept))


sealedLetter : Decoder SealedLetter
sealedLetter =
    Decode.map5 SealedLetter
        (Decode.field "id" Decode.string)
        (Decode.field "ready" Decode.bool)
        (Decode.field "eyebrow" Decode.string)
        (Decode.field "heading" Decode.string)
        (Decode.field "hasSnapshot" Decode.bool)


openedLetter : Decoder OpenedLetter
openedLetter =
    Decode.succeed OpenedLetter
        |> andMap (Decode.field "id" Decode.string)
        |> andMap (Decode.field "openedLabel" Decode.string)
        |> andMap (Decode.field "preview" Decode.string)
        |> andMap (Decode.field "writtenLabel" Decode.string)
        |> andMap (Decode.field "body" Decode.string)
        |> andMap (Decode.field "showCompare" Decode.bool)
        |> andMap (Decode.field "then" (Decode.nullable column))
        |> andMap (Decode.field "today" (Decode.nullable column))


column : Decoder Column
column =
    Decode.map5 Column
        (Decode.field "meta" Decode.string)
        (Decode.field "name" Decode.string)
        (Decode.field "mood" Decode.string)
        (Decode.field "energy" Decode.string)
        (Decode.field "note" Decode.string)


waiting : Decoder Waiting
waiting =
    Decode.map2 Waiting
        (Decode.field "many" Decode.bool)
        (Decode.field "firstId" Decode.string)


kept : Decoder Kept
kept =
    Decode.map5 Kept
        (Decode.field "key" Decode.string)
        (Decode.field "label" Decode.string)
        (Decode.field "to" Decode.string)
        (Decode.field "opensAt" Decode.string)
        (Decode.field "tlock" Decode.string)


shared : Decoder Shared
shared =
    Decode.map6 Shared
        (Decode.field "to" Decode.string)
        (Decode.field "opensAt" Decode.string)
        (Decode.field "tlock" Decode.string)
        (Decode.field "day" Decode.string)
        (Decode.field "waiting" Decode.bool)
        (Decode.field "kept" Decode.bool)


visit : Decoder Visit
visit =
    Decode.succeed Visit
        |> andMap (Decode.field "rangeLabel" Decode.string)
        |> andMap (Decode.field "dayCount" Decode.int)
        |> andMap (Decode.field "noMood" Decode.bool)
        |> andMap (Decode.field "chart" (Decode.nullable chart))
        |> andMap (Decode.field "groups" (Decode.list group))
        |> andMap (Decode.field "showNotable" Decode.bool)
        |> andMap (Decode.field "notableEmpty" Decode.bool)
        |> andMap (Decode.field "lighter" (Decode.list dayNote))
        |> andMap (Decode.field "heavier" (Decode.list dayNote))
        |> andMap (Decode.field "recurring" (Decode.list Decode.string))


group : Decoder { section : String, lines : List String }
group =
    Decode.map2 (\section lines -> { section = section, lines = lines })
        (Decode.field "section" Decode.string)
        (Decode.field "lines" (Decode.list Decode.string))


dayNote : Decoder { title : String, note : String }
dayNote =
    Decode.map2 (\title note -> { title = title, note = note })
        (Decode.field "title" Decode.string)
        (Decode.field "note" Decode.string)


chart : Decoder Chart
chart =
    Decode.map6 Chart
        (Decode.field "label" Decode.string)
        (Decode.field "line" Decode.string)
        (Decode.field "ticks" (Decode.list tick))
        (Decode.field "circles" (Decode.list circle))
        (Decode.field "xlabels" (Decode.list xlabel))
        (Decode.field "caption" Decode.string)


tick : Decoder { y : Float, text : String, strong : Bool }
tick =
    Decode.map3 (\y text strong -> { y = y, text = text, strong = strong })
        (Decode.field "y" Decode.float)
        (Decode.field "text" Decode.string)
        (Decode.field "strong" Decode.bool)


circle : Decoder { x : Float, y : Float, morning : Bool }
circle =
    Decode.map3 (\x y morning -> { x = x, y = y, morning = morning })
        (Decode.field "x" Decode.float)
        (Decode.field "y" Decode.float)
        (Decode.field "morning" Decode.bool)


xlabel : Decoder { x : Float, text : String }
xlabel =
    Decode.map2 (\x text -> { x = x, text = text })
        (Decode.field "x" Decode.float)
        (Decode.field "text" Decode.string)


flags : Decoder Flags
flags =
    Decode.map5 Flags
        (Decode.field "title" Decode.string)
        (Decode.field "notice" Decode.string)
        (Decode.field "medicationToken" Decode.string)
        (Decode.field "medicationFallback" Decode.string)
        (Decode.field "questions" (Decode.list checkQuestion))


checkQuestion : Decoder Question
checkQuestion =
    Decode.succeed Question
        |> andMap (Decode.field "id" Decode.string)
        |> andMap (Decode.field "section" Decode.string)
        |> andMap (Decode.field "label" Decode.string)
        |> andMap (Decode.field "kind" Decode.string)
        |> andMap (Decode.field "min" Decode.float)
        |> andMap (Decode.field "max" Decode.float)
        |> andMap (Decode.field "step" Decode.float)
        |> andMap (Decode.field "hasMax" Decode.bool)
        |> andMap (Decode.field "placeholder" Decode.string)
        |> andMap (Decode.field "value" Decode.string)


andMap : Decoder a -> Decoder (a -> b) -> Decoder b
andMap valueDecoder functionDecoder =
    Decode.map2 (\f v -> f v) functionDecoder valueDecoder
