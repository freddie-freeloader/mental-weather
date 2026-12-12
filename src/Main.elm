port module Main exposing (main)

import Animal
import Browser
import Browser.Dom as Dom
import CheckIn
import Customize
import Dict exposing (Dict)
import Flowers
import Flowers.Brand as Brand
import Flowers.Button as Button
import Flowers.InstallHint as InstallHint
import Flowers.SectionNav as SectionNav
import Flowers.TopBar as TopBar
import Greeting
import HistoryView
import Html exposing (Html, button, div, p, text)
import Html.Attributes exposing (attribute, class)
import Html.Events exposing (onClick)
import Intent
import Json.Decode as Decode
import Json.Encode as Encode
import Letters
import Medication
import Meters
import Noticing
import PansyMark
import Shell
import Task
import Visit
import Welcome
import World


port intent : Encode.Value -> Cmd msg


port notice : (Decode.Value -> msg) -> Sub msg


type alias Flags =
    { theme : String
    , welcomed : Bool
    , section : Int
    , labels : List String
    , greeting : String
    , today : String
    , lede : String
    , world : Decode.Value
    }


type alias Model =
    { theme : String
    , welcomed : Bool
    , section : Int
    , labels : List String
    , moreOpen : Bool
    , greeting : String
    , today : String
    , lede : String
    , world : Result String World.World
    , morning : CheckIn.Model
    , evening : CheckIn.Model
    , preview : Maybe Int
    , backup : String
    , visitMode : String
    , visitSince : String
    , visitNote : String
    , customize : Customize.Model
    , meds : Medication.Model
    , letters : Letters.Model
    , phases : Dict String Letters.Phase
    }


type Msg
    = ToggleTheme
    | GoHome
    | ToggleMore
    | SelectTab Int
    | SelectFromArrow Int
    | CloseMore
    | Begin
    | Focused (Result Dom.Error ())
    | Notice Decode.Value
    | Morning CheckIn.Msg
    | Evening CheckIn.Msg
    | AnimalMsg Animal.Msg
    | HistoryMsg HistoryView.Msg
    | MeterMsg Meters.Msg
    | MedMsg Medication.Msg
    | CustomizeMsg Customize.Msg
    | VisitMsg Visit.Msg
    | LettersMsg Letters.Msg
    | Snooze String
    | LetGo String
    | InstallAdd
    | InstallDismiss


type Notice
    = Tick TickInfo
    | Checkin Saved
    | MedNote String Bool Bool
    | LetterStatus String Bool Bool
    | LovedOffer { until : String, fits : Bool, link : String, canShare : Bool }
    | LetterOpen String String
    | ShareNote String
    | KeptNotice String Bool
    | SharedPhase String String String
    | DateSummary String
    | Permission String
    | BackupNote String
    | LovedFile (Maybe World.Shared)
    | Preview Int
    | Escape
    | Arrow Int
    | IgnoreNotice


type alias TickInfo =
    { greeting : String
    , today : String
    , lede : String
    , labels : List String
    , world : Decode.Value
    , replaceForms : Bool
    , replaceQuestions : Bool
    , replaceInvites : Bool
    , focus : Maybe String
    , backup : Maybe String
    }


type alias Saved =
    { kind : String
    , message : String
    , showCard : Bool
    , cardTitle : String
    , emoji : String
    , name : String
    , body : String
    , goAnimal : Bool
    }


main : Program Flags Model Msg
main =
    Browser.element
        { init = init
        , view = view
        , update = update
        , subscriptions = subscriptions
        }


init : Flags -> ( Model, Cmd Msg )
init flags =
    let
        decoded =
            World.decode flags.world

        ( morning, morningCmd ) =
            CheckIn.boot
                (case decoded of
                    Ok world ->
                        world.morning

                    Err _ ->
                        emptyFlags
                )

        ( evening, eveningCmd ) =
            CheckIn.boot
                (case decoded of
                    Ok world ->
                        world.evening

                    Err _ ->
                        emptyFlags
                )

        model =
            { theme = normalizeTheme flags.theme
            , welcomed = flags.welcomed
            , section = flags.section
            , labels = flags.labels
            , moreOpen = False
            , greeting = flags.greeting
            , today = flags.today
            , lede = flags.lede
            , world = Result.mapError Decode.errorToString decoded
            , morning = morning
            , evening = evening
            , preview = Nothing
            , backup = ""
            , visitMode = "four-weeks"
            , visitSince = ""
            , visitNote =
                case decoded of
                    Ok world ->
                        world.visitNote

                    Err _ ->
                        ""
            , customize =
                case decoded of
                    Ok world ->
                        Customize.boot world

                    Err _ ->
                        blankCustomize
            , meds =
                Medication.boot
                    (case decoded of
                        Ok world ->
                            world.medication

                        Err _ ->
                            emptyMeds
                    )
            , letters =
                Letters.boot
                    (case decoded of
                        Ok world ->
                            world.tomorrowDate

                        Err _ ->
                            ""
                    )
            , phases = Dict.empty
            }

        ( opened, openCmd ) =
            queueOpens model
    in
    ( opened
    , Cmd.batch
        [ Cmd.map Morning morningCmd
        , Cmd.map Evening eveningCmd
        , openCmd
        ]
    )


emptyFlags : CheckIn.Flags
emptyFlags =
    { title = ""
    , notice = ""
    , medicationToken = ""
    , medicationFallback = ""
    , questions = []
    }


emptyMeds : World.Meds
emptyMeds =
    { today = "", saved = [], days = [] }


blankCustomize : Customize.Model
blankCustomize =
    { morning = []
    , evening = []
    , kind = "morning"
    , draftLabel = ""
    , draftSection = ""
    , draftKind = "slider"
    , draftMin = "0"
    , draftMax = "4"
    , draftStep = "1"
    , titles = Dict.empty
    , enabled = False
    , items = []
    , custom = []
    , permission = ""
    , typesOpen = False
    , wordsOpen = Nothing
    }


normalizeTheme : String -> String
normalizeTheme theme =
    if theme == "light" then
        "light"

    else
        "dark"


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        ToggleTheme ->
            let
                next =
                    if model.theme == "dark" then
                        "light"

                    else
                        "dark"
            in
            ( { model | theme = next }, intent (Intent.tag "theme" [ ( "value", Encode.string next ) ]) )

        GoHome ->
            ( { model | section = 0, moreOpen = False, welcomed = True }, intent (Intent.tag "home" []) )

        ToggleMore ->
            ( { model | moreOpen = not model.moreOpen }, Cmd.none )

        SelectTab index ->
            ( { model | section = index, moreOpen = False }, focusAfterClick index )

        SelectFromArrow index ->
            ( { model | section = index }, Cmd.none )

        CloseMore ->
            ( { model | moreOpen = False }, focusMore )

        Begin ->
            ( { model | welcomed = True }, intent (Intent.tag "begin" []) )

        Focused _ ->
            ( model, Cmd.none )

        Notice value ->
            case Decode.decodeValue noticeDecoder value of
                Ok arrived ->
                    applyNotice arrived model

                Err _ ->
                    ( model, Cmd.none )

        Morning check ->
            let
                ( next, cmd, effect ) =
                    CheckIn.update check model.morning
            in
            ( { model | morning = next }, Cmd.batch [ Cmd.map Morning cmd, submit "morning" model.morning.title effect ] )

        Evening check ->
            let
                ( next, cmd, effect ) =
                    CheckIn.update check model.evening
            in
            ( { model | evening = next }, Cmd.batch [ Cmd.map Evening cmd, submit "evening" model.evening.title effect ] )

        AnimalMsg choice ->
            case model.world of
                Ok world ->
                    let
                        ( preview, effect ) =
                            Animal.update (List.length world.animal.items) model.preview choice
                    in
                    ( { model | preview = preview }, maybeIntent effect )

                Err _ ->
                    ( model, Cmd.none )

        HistoryMsg choice ->
            ( model, intent (HistoryView.effect choice) )

        MeterMsg choice ->
            ( model, intent (Meters.effect choice) )

        MedMsg choice ->
            let
                ( next, cmd, effect ) =
                    Medication.update choice model.meds
            in
            ( { model | meds = next }, Cmd.batch [ Cmd.map MedMsg cmd, maybeIntent effect ] )

        CustomizeMsg choice ->
            let
                ( next, effect ) =
                    Customize.update model.customize choice
            in
            ( { model | customize = next }, maybeIntent effect )

        VisitMsg choice ->
            ( applyVisit choice model, maybeIntent (Visit.effect model.visitMode model.visitSince choice) )

        LettersMsg choice ->
            case model.world of
                Ok world ->
                    let
                        ( next, effect ) =
                            Letters.update world choice model.letters

                        reading =
                            case choice of
                                Letters.ReadWaiting _ ->
                                    True

                                _ ->
                                    False
                    in
                    ( { model
                        | letters = next
                        , section =
                            if reading then
                                11

                            else
                                model.section
                        , moreOpen =
                            if reading then
                                False

                            else
                                model.moreOpen
                      }
                    , Cmd.batch
                        [ maybeIntent effect
                        , if reading then
                            Cmd.none

                          else
                            case choice of
                                Letters.AskDelete _ ->
                                    focus "keep-letter"

                                _ ->
                                    Cmd.none
                        ]
                    )

                Err _ ->
                    ( model, Cmd.none )

        Snooze id ->
            ( model, intent (Intent.tag "snooze" [ ( "id", Encode.string id ) ]) )

        LetGo id ->
            ( model, intent (Intent.tag "letGo" [ ( "id", Encode.string id ) ]) )

        InstallAdd ->
            ( model, intent (Intent.tag "installAdd" []) )

        InstallDismiss ->
            ( model, intent (Intent.tag "installDismiss" []) )


applyVisit : Visit.Msg -> Model -> Model
applyVisit msg model =
    case msg of
        Visit.FourWeeks ->
            { model | visitMode = "four-weeks" }

        Visit.Since ->
            { model | visitMode = "since" }

        Visit.SetSince value ->
            { model | visitMode = "since", visitSince = value }

        Visit.Note value ->
            { model | visitNote = String.left 4000 value }

        Visit.Print ->
            model


submit : String -> String -> CheckIn.Effect -> Cmd Msg
submit kind title effect =
    case effect of
        CheckIn.SubmitAnswers answers ->
            intent
                (Intent.tag "saveCheckIn"
                    [ ( "kind", Encode.string kind )
                    , ( "title", Encode.string title )
                    , ( "answers", Encode.list (\item -> Encode.object [ ( "id", Encode.string item.id ), ( "value", Encode.string item.value ) ]) answers )
                    ]
                )

        CheckIn.NoEffect ->
            Cmd.none


maybeIntent : Maybe Encode.Value -> Cmd Msg
maybeIntent effect =
    case effect of
        Just value ->
            intent value

        Nothing ->
            Cmd.none


applyNotice : Notice -> Model -> ( Model, Cmd Msg )
applyNotice arrived model =
    case arrived of
        Tick info ->
            applyTick info model

        Checkin saved ->
            let
                answered =
                    CheckIn.Answered
                        { message = saved.message
                        , showCard = saved.showCard
                        , cardTitle = saved.cardTitle
                        , emoji = saved.emoji
                        , name = saved.name
                        , body = saved.body
                        }
            in
            if saved.kind == "evening" then
                let
                    ( evening, cmd, _ ) =
                        CheckIn.update answered model.evening
                in
                ( { model
                    | evening = evening
                    , section =
                        if saved.goAnimal then
                            2

                        else
                            model.section
                    , moreOpen =
                        if saved.goAnimal then
                            False

                        else
                            model.moreOpen
                  }
                , Cmd.map Evening cmd
                )

            else
                let
                    ( morning, cmd, _ ) =
                        CheckIn.update answered model.morning
                in
                ( { model | morning = morning }, Cmd.map Morning cmd )

        MedNote status visible clear ->
            ( { model | meds = Medication.note status visible clear model.meds }, Cmd.none )

        LetterStatus status busy clear ->
            ( { model | letters = Letters.applyStatus status busy clear model.letters }, Cmd.none )

        LovedOffer offer ->
            ( { model | letters = Letters.receiveOffer offer model.letters }, Cmd.none )

        LetterOpen id phase ->
            ( { model | letters = Letters.applyOpen id phase model.letters }
            , if phase == "opened" then
                focus "letter-paper"

              else
                Cmd.none
            )

        ShareNote note ->
            ( { model | letters = Letters.applyShare note model.letters }, Cmd.none )

        KeptNotice tlock saved ->
            let
                phase =
                    phaseOf model tlock
            in
            ( { model | phases = Dict.insert tlock { phase | kept = saved || phase.kept } model.phases }, Cmd.none )

        SharedPhase tlock phase body ->
            let
                current =
                    phaseOf model tlock
            in
            ( { model | phases = Dict.insert tlock { current | phase = phase, body = body } model.phases }, Cmd.none )

        DateSummary summary ->
            let
                letters =
                    model.letters
            in
            ( { model | letters = { letters | dateSummary = summary } }, Cmd.none )

        Permission note ->
            let
                customize =
                    model.customize
            in
            ( { model | customize = { customize | permission = note } }, Cmd.none )

        BackupNote text ->
            ( { model | backup = text }, Cmd.none )

        LovedFile letter ->
            queueOpens { model | letters = Letters.applyFile letter model.letters }

        Preview index ->
            ( { model | preview = Just index }, Cmd.none )

        Escape ->
            ( { model | moreOpen = False }, focusMore )

        Arrow index ->
            ( { model | section = index }, Cmd.none )

        IgnoreNotice ->
            ( model, Cmd.none )


applyTick : TickInfo -> Model -> ( Model, Cmd Msg )
applyTick info model =
    case World.decode info.world of
        Err err ->
            ( { model | world = Err (Decode.errorToString err) }, Cmd.none )

        Ok world ->
            let
                base =
                    { model
                        | greeting = info.greeting
                        , today = info.today
                        , lede = info.lede
                        , labels = info.labels
                        , world = Ok world
                        , meds = Medication.sync world.medication.saved model.meds
                        , backup = Maybe.withDefault model.backup info.backup
                        , customize =
                            model.customize
                                |> (if info.replaceQuestions then
                                        Customize.replaceQuestions world

                                    else
                                        identity
                                   )
                                |> (if info.replaceInvites then
                                        Customize.replaceInvites world

                                    else
                                        identity
                                   )
                    }

                ( formed, formCmd ) =
                    if info.replaceForms then
                        replaceForms world base

                    else
                        ( base, Cmd.none )

                ( opened, openCmd ) =
                    queueOpens formed
            in
            ( opened
            , Cmd.batch
                [ formCmd
                , openCmd
                , case info.focus of
                    Just id ->
                        focus id

                    Nothing ->
                        Cmd.none
                ]
            )


replaceForms : World.World -> Model -> ( Model, Cmd Msg )
replaceForms world model =
    let
        ( morning, morningCmd, _ ) =
            CheckIn.update (CheckIn.Replace world.morning) model.morning

        ( evening, eveningCmd, _ ) =
            CheckIn.update (CheckIn.Replace world.evening) model.evening
    in
    ( { model | morning = morning, evening = evening }
    , Cmd.batch [ Cmd.map Morning morningCmd, Cmd.map Evening eveningCmd ]
    )


queueOpens : Model -> ( Model, Cmd Msg )
queueOpens model =
    case model.world of
        Err _ ->
            ( model, Cmd.none )

        Ok world ->
            let
                pending =
                    Letters.due world model.letters
                        |> List.filter (\letter -> needsOpen (phaseOf model letter.tlock).phase && not letter.waiting)
            in
            ( List.foldl markOpening model pending
            , Cmd.batch (List.map (\letter -> intent (Letters.opens letter)) pending)
            )


needsOpen : String -> Bool
needsOpen phase =
    phase == "idle" || phase == "unavailable" || phase == "early"


markOpening : World.Shared -> Model -> Model
markOpening letter model =
    let
        phase =
            phaseOf model letter.tlock
    in
    { model | phases = Dict.insert letter.tlock { phase | phase = "opening" } model.phases }


phaseOf : Model -> String -> Letters.Phase
phaseOf model tlock =
    Dict.get tlock model.phases
        |> Maybe.withDefault { phase = "idle", body = "", kept = False }


focusAfterClick : Int -> Cmd Msg
focusAfterClick index =
    if Shell.restoresFocus False index then
        focusMore

    else
        Cmd.none


focusMore : Cmd Msg
focusMore =
    focus "more-toggle"


focus : String -> Cmd Msg
focus id =
    Task.attempt Focused (Dom.focus id)


subscriptions : Model -> Sub Msg
subscriptions _ =
    notice Notice


noticeDecoder : Decode.Decoder Notice
noticeDecoder =
    Decode.field "tag" Decode.string |> Decode.andThen noticeOf


noticeOf : String -> Decode.Decoder Notice
noticeOf tag =
    case tag of
        "tick" ->
            Decode.map Tick tickInfo

        "checkin" ->
            Decode.map Checkin savedInfo

        "medNote" ->
            Decode.map3 MedNote
                (Decode.field "text" Decode.string)
                (Decode.field "visible" Decode.bool)
                (Decode.field "clearForm" Decode.bool)

        "letterStatus" ->
            Decode.map3 LetterStatus
                (Decode.field "status" Decode.string)
                (Decode.field "busy" Decode.bool)
                (Decode.field "clear" Decode.bool)

        "lovedOffer" ->
            Decode.map4
                (\until fits link canShare -> LovedOffer { until = until, fits = fits, link = link, canShare = canShare })
                (Decode.field "until" Decode.string)
                (Decode.field "fits" Decode.bool)
                (Decode.field "link" Decode.string)
                (Decode.field "canShare" Decode.bool)

        "letterOpen" ->
            Decode.map2 LetterOpen (Decode.field "id" Decode.string) (Decode.field "phase" Decode.string)

        "shareNote" ->
            Decode.map ShareNote (Decode.field "note" Decode.string)

        "kept" ->
            Decode.map2 KeptNotice (Decode.field "tlock" Decode.string) (Decode.field "saved" Decode.bool)

        "sharedPhase" ->
            Decode.map3 SharedPhase
                (Decode.field "tlock" Decode.string)
                (Decode.field "phase" Decode.string)
                (Decode.field "body" Decode.string)

        "dateSummary" ->
            Decode.map DateSummary (Decode.field "summary" Decode.string)

        "permission" ->
            Decode.map Permission (Decode.field "note" Decode.string)

        "backup" ->
            Decode.map BackupNote (Decode.field "text" Decode.string)

        "lovedFile" ->
            Decode.map LovedFile (Decode.field "letter" (Decode.nullable World.decodeShared))

        "preview" ->
            Decode.map Preview (Decode.field "index" Decode.int)

        "escape" ->
            Decode.succeed Escape

        "arrow" ->
            Decode.map Arrow (Decode.field "index" Decode.int)

        _ ->
            Decode.succeed IgnoreNotice


tickInfo : Decode.Decoder TickInfo
tickInfo =
    Decode.map8
        (\greeting today lede labels world forms questions invites ->
            { greeting = greeting
            , today = today
            , lede = lede
            , labels = labels
            , world = world
            , replaceForms = forms
            , replaceQuestions = questions
            , replaceInvites = invites
            , focus = Nothing
            , backup = Nothing
            }
        )
        (Decode.field "greeting" Decode.string)
        (Decode.field "today" Decode.string)
        (Decode.field "lede" Decode.string)
        (Decode.field "labels" (Decode.list Decode.string))
        (Decode.field "world" Decode.value)
        (flag "replaceForms")
        (flag "replaceQuestions")
        (flag "replaceInvites")
        |> Decode.andThen
            (\info ->
                Decode.map2
                    (\focusId backup -> { info | focus = focusId, backup = backup })
                    (optional "focus" Decode.string)
                    (optional "backup" Decode.string)
            )


savedInfo : Decode.Decoder Saved
savedInfo =
    Decode.succeed Saved
        |> andMap (Decode.field "kind" Decode.string)
        |> andMap (Decode.field "message" Decode.string)
        |> andMap (Decode.field "showCard" Decode.bool)
        |> andMap (Decode.field "cardTitle" Decode.string)
        |> andMap (Decode.field "emoji" Decode.string)
        |> andMap (Decode.field "name" Decode.string)
        |> andMap (Decode.field "body" Decode.string)
        |> andMap (Decode.field "goAnimal" Decode.bool)


flag : String -> Decode.Decoder Bool
flag name =
    Decode.oneOf [ Decode.field name Decode.bool, Decode.succeed False ]


optional : String -> Decode.Decoder a -> Decode.Decoder (Maybe a)
optional name decoder =
    Decode.oneOf [ Decode.field name (Decode.map Just decoder), Decode.succeed Nothing ]


andMap : Decode.Decoder a -> Decode.Decoder (a -> b) -> Decode.Decoder b
andMap valueDecoder functionDecoder =
    Decode.map2 (\f v -> f v) functionDecoder valueDecoder


view : Model -> Html Msg
view model =
    div [ class "app" ]
        [ case model.world of
            Ok world ->
                case world.shared of
                    Just letter ->
                        div [ class "screen" ] [ Html.map LettersMsg (Letters.sharedView (phaseOf model) letter) ]

                    Nothing ->
                        text ""

            Err message ->
                p [ class "notice-inline" ] [ text message ]
        , TopBar.view [ attribute "data-flowers" Flowers.name ]
            [ Brand.view
                { onPress = GoHome
                , mark = PansyMark.view
                , kicker = "Ophelia's"
                , title = "Pansies"
                }
            , if model.welcomed then
                sectionNav model

              else
                text ""
            , Button.theme { dark = model.theme == "dark", onPress = ToggleTheme }
            ]
        , if model.welcomed then
            div []
                [ Greeting.view { greeting = model.greeting, today = model.today, lede = model.lede }
                , case model.world of
                    Ok world ->
                        if model.section == 0 || model.section == 1 then
                            case world.letters.waiting of
                                Just waiting ->
                                    Html.map LettersMsg (Letters.waiting waiting)

                                Nothing ->
                                    text ""

                        else
                            text ""

                    Err _ ->
                        text ""
                , div [ class "screen" ]
                    [ case model.world of
                        Ok world ->
                            if model.section == 0 || model.section == 1 then
                                dueCards world.due

                            else
                                text ""

                        Err _ ->
                            text ""
                    , panel model
                    ]
                , case model.world of
                    Ok world ->
                        if world.install then
                            InstallHint.view
                                { message = "Pansies can sit on your home screen. Only if you want it. You can still add it later from the browser menu."
                                , onAdd = InstallAdd
                                , onDismiss = InstallDismiss
                                }

                        else
                            text ""

                    Err _ ->
                        text ""
                ]

          else
            Welcome.view Begin
        ]


dueCards : List World.Due -> Html Msg
dueCards items =
    if List.isEmpty items then
        text ""

    else
        div [ class "invite-stack", attribute "aria-live" "polite" ]
            (List.map dueCard items)


dueCard : World.Due -> Html Msg
dueCard item =
    Html.aside [ class "invite-card", attribute "data-testid" "invitation-card", attribute "aria-label" "Gentle invitation" ]
        [ p [ class "invite-kicker" ] [ text "If you'd like" ]
        , p [ class "invite-message" ] [ text item.message ]
        , div [ class "invite-actions" ]
            [ button [ Html.Attributes.type_ "button", class "btn", attribute "data-testid" "invitation-snooze", onClick (Snooze item.id) ] [ text "Snooze an hour" ]
            , button [ Html.Attributes.type_ "button", class "btn", attribute "data-testid" "invitation-let-go", onClick (LetGo item.id) ] [ text "Let go for today" ]
            ]
        ]


panel : Model -> Html Msg
panel model =
    div
        [ attribute "role" "tabpanel"
        , attribute "id" ("tabpanel-" ++ String.fromInt model.section)
        , attribute "aria-labelledby" ("tab-" ++ String.fromInt model.section)
        ]
        [ case model.world of
            Err _ ->
                text ""

            Ok world ->
                case model.section of
                    0 ->
                        Html.map Morning (CheckIn.view model.morning)

                    1 ->
                        Html.map Evening (CheckIn.view model.evening)

                    2 ->
                        Html.map AnimalMsg (Animal.view world model.preview)

                    3 ->
                        Html.map HistoryMsg (HistoryView.view world.history model.backup)

                    4 ->
                        Html.map MeterMsg (Meters.viewCoffee world.coffee)

                    5 ->
                        Html.map MeterMsg (Meters.viewWasser world.wasser)

                    6 ->
                        Meters.viewZiggy world.ziggy

                    7 ->
                        Html.map MedMsg (Medication.view world.medication model.meds)

                    8 ->
                        Html.map CustomizeMsg (Customize.view world.editorNote model.customize)

                    9 ->
                        Html.map VisitMsg (Visit.view model.visitMode model.visitSince world.visitToday world.visit model.visitNote)

                    10 ->
                        Noticing.view world.insights

                    11 ->
                        Html.map LettersMsg (Letters.view (phaseOf model) world model.letters)

                    _ ->
                        text ""
        ]


sectionNav : Model -> Html Msg
sectionNav model =
    let
        indexed =
            List.indexedMap Tuple.pair model.labels
    in
    SectionNav.bar
        [ attribute "role" "tablist"
        , attribute "aria-label" "Check-ins"
        ]
        (List.map (tab model.section) (List.take Shell.primaryCount indexed)
            ++ [ SectionNav.more
                    { open = model.moreOpen
                    , current = model.section >= Shell.primaryCount
                    , toggleId = "more-toggle"
                    , panelId = "more-panel"
                    , onToggle = ToggleMore
                    , items = List.map (tab model.section) (List.drop Shell.primaryCount indexed)
                    }
               ]
        )


tab : Int -> ( Int, String ) -> Html Msg
tab current ( index, label ) =
    SectionNav.tab
        { label = label
        , short = Just (Shell.shortLabel index label)
        , current = current == index
        , attrs =
            [ attribute "role" "tab"
            , attribute "id" ("tab-" ++ String.fromInt index)
            , attribute "aria-controls" ("tabpanel-" ++ String.fromInt index)
            , attribute "aria-selected"
                (if current == index then
                    "true"

                 else
                    "false"
                )
            , onClick (SelectTab index)
            ]
        }
